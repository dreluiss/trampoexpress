import {
  procedimentoFreelancer,
  procedimentoEstabelecimento,
  procedimentoAutenticado,
  router,
} from "../trpc";
import {
  interesseSchema,
  conviteSchema,
  selecionarCandidatoSchema,
  confirmarTermosSchema,
  recusarSelecaoSchema,
  registrarComparecimentoSchema,
  contestarFaltaSchema,
  CHAVES_CONFIGURACAO,
  EstadoCandidatura,
  EstadoVaga,
  PapelCandidatura,
  AutorAcao,
  OrigemCandidatura,
  configuracaoRepositorio,
  candidaturaRepositorio,
  vagaRepositorio,
  freelancerRepositorio,
  estabelecimentoRepositorio,
  logRepositorio,
  metricaRepositorio,
  notificacaoRepositorio,
  core,
} from "@/server/api/deps";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

export const candidaturaRouter = router({
  minhas: procedimentoFreelancer.query(async ({ ctx }) => {
    return candidaturaRepositorio.listarPorFreelancer(ctx.db, ctx.freelancerId);
  }),

  porVaga: procedimentoEstabelecimento
    .input(z.object({ vagaId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const vaga = await ctx.db.vaga.findUnique({
        where: { id: input.vagaId },
        select: { estabelecimentoId: true },
      });
      if (!vaga || vaga.estabelecimentoId !== ctx.estabelecimentoId) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      return candidaturaRepositorio.listarPorVaga(ctx.db, input.vagaId);
    }),

  demonstrarInteresse: procedimentoFreelancer
    .input(interesseSchema)
    .mutation(async ({ ctx, input }) => {
      if (!ctx.perfilVerificado) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Perfil não verificado" });
      }
      return await ctx.db.$transaction(async (tx) => {
        const vagaRaw = await vagaRepositorio.buscarParaAtualizar(tx as any, input.vagaId);
        if (!vagaRaw) throw new TRPCError({ code: "NOT_FOUND" });
        const vaga = { ...vagaRaw, estado: vagaRaw.estado as unknown as EstadoVaga };
        const freelancer = await freelancerRepositorio.buscarPorId(tx as any, ctx.freelancerId);
        if (!freelancer) throw new TRPCError({ code: "NOT_FOUND" });

        const existenteRaw = await candidaturaRepositorio.buscar(tx as any, input.vagaId, ctx.freelancerId);
        const existente = existenteRaw
          ? { ...existenteRaw, estado: existenteRaw.estado as unknown as EstadoCandidatura, papel: existenteRaw.papel as unknown as PapelCandidatura }
          : undefined;
        const ativas = await freelancerRepositorio.contarCandidaturasAtivas(tx as any, ctx.freelancerId);

        const decisao = core.candidatura.candidatar({
          agora: ctx.agora,
          vaga,
          freelancer,
          candidaturaExistente: existente,
          candidaturasAtivasCount: ativas,
          perfilVerificado: ctx.perfilVerificado,
          origem: OrigemCandidatura.INTERESSE_FREELANCER as any,
        });
        if (!decisao.ok) throw new TRPCError({ code: "BAD_REQUEST", message: decisao.motivo });

        let criada;
        if (decisao.efeitosCandidatura && decisao.efeitosCandidatura.length > 0) {
          criada = await tx.candidatura.create({
            data: {
              vagaId: input.vagaId,
              freelancerId: ctx.freelancerId,
              origem: OrigemCandidatura.INTERESSE_FREELANCER as any,
              ...(decisao.efeitosCandidatura[0]?.atualizar as any),
            },
          });
        }

        if (vaga.estado === EstadoVaga.PUBLICADA) {
          const decVaga = core.vaga.transitarParaEmSelecao(ctx.agora, vaga, ctx.session!.usuarioId!);
          if (decVaga.efeitosVaga) {
            for (const ef of decVaga.efeitosVaga) {
              await tx.vaga.update({ where: { id: ef.vagaId }, data: ef.atualizar });
            }
            if (decVaga.transicoes) await logRepositorio.registrar(tx as any, decVaga.transicoes);
          }
          await metricaRepositorio.registrar(tx as any, "primeiro_interesse", {
            vagaId: input.vagaId,
            usuarioId: ctx.session!.usuarioId!,
            candidaturaId: criada?.id,
          });
        }

        await metricaRepositorio.registrar(tx as any, "candidatura_criada", {
          vagaId: input.vagaId,
          usuarioId: ctx.session!.usuarioId!,
          candidaturaId: criada?.id,
        });
        return criada;
      });
    }),

  selecionar: procedimentoEstabelecimento
    .input(selecionarCandidatoSchema)
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.$transaction(async (tx) => {
        const vagaRaw = await vagaRepositorio.buscarParaAtualizar(tx as any, input.vagaId);
        if (!vagaRaw || vagaRaw.estabelecimentoId !== ctx.estabelecimentoId) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        const candidaturaRaw = await candidaturaRepositorio.buscar(tx as any, input.vagaId, input.freelancerId);
        if (!candidaturaRaw) throw new TRPCError({ code: "NOT_FOUND" });
        const candidatura = {
          ...candidaturaRaw,
          estado: candidaturaRaw.estado as unknown as EstadoCandidatura,
          papel: candidaturaRaw.papel as unknown as PapelCandidatura,
        };

        const cfg = await configuracaoRepositorio.buscarTodas(tx as any);
        const decisao = core.candidatura.selecionar({
          agora: ctx.agora,
          candidatura,
          papel: input.papel,
          janelaSelecaoMinutos: Number(cfg[CHAVES_CONFIGURACAO.JANELA_SELECAO_MINUTOS] ?? 120),
          estabelecimentoUsuarioId: ctx.session!.usuarioId!,
        });
        if (!decisao.ok) throw new TRPCError({ code: "BAD_REQUEST", message: decisao.motivo });

        if (decisao.efeitosCandidatura) {
          for (const ef of decisao.efeitosCandidatura) {
            if (ef.candidaturaId) {
              await tx.candidatura.update({ where: { id: ef.candidaturaId }, data: ef.atualizar as any });
            }
          }
        }
        if (decisao.transicoes) {
          await logRepositorio.registrar(tx as any, decisao.transicoes);
        }
        await metricaRepositorio.registrar(tx as any, "selecao_realizada", {
          vagaId: input.vagaId,
          usuarioId: ctx.session!.usuarioId!,
          candidaturaId: candidatura.id,
          dados: { papel: input.papel },
        });

        return true;
      });
    }),

  confirmarTermos: procedimentoFreelancer
    .input(confirmarTermosSchema)
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.$transaction(async (tx) => {
        const vagaRaw = await vagaRepositorio.buscarParaAtualizar(tx as any, input.vagaId);
        if (!vagaRaw) throw new TRPCError({ code: "NOT_FOUND" });
        const vaga = { ...vagaRaw, estado: vagaRaw.estado as unknown as EstadoVaga };
        const candidaturaRaw = await candidaturaRepositorio.buscar(tx as any, input.vagaId, ctx.freelancerId);
        if (!candidaturaRaw) throw new TRPCError({ code: "NOT_FOUND" });
        if (candidaturaRaw.freelancerId !== ctx.freelancerId) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        const candidatura = {
          ...candidaturaRaw,
          estado: candidaturaRaw.estado as unknown as EstadoCandidatura,
          papel: candidaturaRaw.papel as unknown as PapelCandidatura,
        };

        const decisao = core.candidatura.confirmar({
          agora: ctx.agora,
          candidatura,
          vaga,
          freelancerUsuarioId: ctx.session!.usuarioId!,
          existemOutrosSelecionados: true,
        });
        if (!decisao.ok) throw new TRPCError({ code: "BAD_REQUEST", message: decisao.motivo });

        if (decisao.efeitosCandidatura) {
          for (const ef of decisao.efeitosCandidatura) {
            if (ef.candidaturaId) {
              await tx.candidatura.update({ where: { id: ef.candidaturaId }, data: ef.atualizar as any });
            }
          }
        }
        if (decisao.efeitosVaga) {
          for (const ef of decisao.efeitosVaga) {
            await tx.vaga.update({ where: { id: ef.vagaId }, data: ef.atualizar as any });
          }
          await metricaRepositorio.registrar(tx as any, "aceite_mutuo", {
            vagaId: input.vagaId,
            usuarioId: ctx.session!.usuarioId!,
            candidaturaId: candidatura.id,
          });
          await tx.perfilFreelancer.update({
            where: { id: ctx.freelancerId },
            data: { totalConfirmacoes: { increment: 1 } },
          });
          await tx.perfilEstabelecimento.update({
            where: { id: vaga.estabelecimentoId },
            data: { totalContratacoes: { increment: 1 } },
          });
        }
        if (decisao.transicoes) {
          await logRepositorio.registrar(tx as any, decisao.transicoes);
        }

        return true;
      });
    }),

  recusar: procedimentoFreelancer
    .input(recusarSelecaoSchema)
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.$transaction(async (tx) => {
        const candidaturaRaw = await candidaturaRepositorio.buscar(tx as any, input.vagaId, ctx.freelancerId);
        if (!candidaturaRaw) throw new TRPCError({ code: "NOT_FOUND" });
        const candidatura = {
          ...candidaturaRaw,
          estado: candidaturaRaw.estado as unknown as EstadoCandidatura,
          papel: candidaturaRaw.papel as unknown as PapelCandidatura,
        };

        const decisao = core.candidatura.recusar({
          agora: ctx.agora,
          candidatura,
          freelancerUsuarioId: ctx.session!.usuarioId!,
        });
        if (!decisao.ok) throw new TRPCError({ code: "BAD_REQUEST", message: decisao.motivo });

        if (decisao.efeitosCandidatura) {
          for (const ef of decisao.efeitosCandidatura) {
            if (ef.candidaturaId) {
              await tx.candidatura.update({ where: { id: ef.candidaturaId }, data: ef.atualizar as any });
            }
          }
        }
        if (decisao.transicoes) {
          await logRepositorio.registrar(tx as any, decisao.transicoes);
        }
        return true;
      });
    }),

  registrarComparecimento: procedimentoEstabelecimento
    .input(registrarComparecimentoSchema)
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.$transaction(async (tx) => {
        const candidaturaRaw = await candidaturaRepositorio.buscarPorId(tx as any, input.candidaturaId);
        if (!candidaturaRaw) throw new TRPCError({ code: "NOT_FOUND" });
        const candidatura = {
          ...candidaturaRaw,
          estado: candidaturaRaw.estado as unknown as EstadoCandidatura,
          papel: candidaturaRaw.papel as unknown as PapelCandidatura,
        };
        const vaga = await tx.vaga.findUnique({ where: { id: candidatura.vagaId } });
        if (!vaga || vaga.estabelecimentoId !== ctx.estabelecimentoId) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        const cfg = await configuracaoRepositorio.buscarTodas(tx as any);
        const contestacaoHoras = Number(cfg[CHAVES_CONFIGURACAO.CONTESTACAO_HORAS] ?? 48);

        const decisao = core.candidatura.registrarComparecimento({
          agora: ctx.agora,
          candidatura,
          compareceu: input.compareceu,
          contestacaoHoras,
          estabelecimentoUsuarioId: ctx.session!.usuarioId!,
        });
        if (!decisao.ok) throw new TRPCError({ code: "BAD_REQUEST", message: decisao.motivo });

        if (decisao.efeitosCandidatura) {
          for (const ef of decisao.efeitosCandidatura) {
            if (ef.candidaturaId) {
              await tx.candidatura.update({ where: { id: ef.candidaturaId }, data: ef.atualizar as any });
            }
          }
        }
        if (decisao.transicoes) {
          await logRepositorio.registrar(tx as any, decisao.transicoes);
        }

        if (input.compareceu) {
          await tx.perfilFreelancer.update({
            where: { id: candidatura.freelancerId },
            data: { tramposConcluidos: { increment: 1 } },
          });
          const parceiro = await tx.parceria.findUnique({
            where: {
              estabelecimentoId_freelancerId: {
                estabelecimentoId: ctx.estabelecimentoId,
                freelancerId: candidatura.freelancerId,
              },
            },
          });
          if (parceiro) {
            await tx.parceria.update({
              where: { id: parceiro.id },
              data: { tramposConcluidos: { increment: 1 }, ultimoTrampoEm: ctx.agora },
            });
          } else {
            await tx.parceria.create({
              data: {
                estabelecimentoId: ctx.estabelecimentoId,
                freelancerId: candidatura.freelancerId,
                primeiroTrampoEm: ctx.agora,
                ultimoTrampoEm: ctx.agora,
              },
            });
          }
        } else {
          await tx.perfilFreelancer.update({
            where: { id: candidatura.freelancerId },
            data: { totalFaltas: { increment: 1 } },
          });
        }
        await metricaRepositorio.registrar(tx as any, "comparecimento_registrado", {
          vagaId: candidatura.vagaId,
          usuarioId: ctx.session!.usuarioId!,
          candidaturaId: candidatura.id,
          dados: { compareceu: input.compareceu },
        });
        return true;
      });
    }),

  contestarFalta: procedimentoFreelancer
    .input(contestarFaltaSchema)
    .mutation(async ({ ctx, input }) => {
      const candidatura = await ctx.db.candidatura.findUnique({
        where: { id: input.candidaturaId },
      });
      if (!candidatura || candidatura.freelancerId !== ctx.freelancerId) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      if (candidatura.compareceu !== false) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Não há falta para contestar" });
      }
      if (!candidatura.contestacaoExpiraEm || candidatura.contestacaoExpiraEm <= ctx.agora) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Prazo de contestação encerrado" });
      }
      return ctx.db.contestacao.upsert({
        where: { candidaturaId: input.candidaturaId },
        create: { candidaturaId: input.candidaturaId, motivo: input.motivo },
        update: { motivo: input.motivo },
      });
    }),
});
