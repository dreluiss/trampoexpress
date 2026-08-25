import { publicProcedure, procedimentoEstabelecimento, router } from "../trpc";
import {
  criarVagaSchema,
  listarVagasSchema,
  EstadoVaga,
  AutorAcao,
  CHAVES_CONFIGURACAO,
  configuracaoRepositorio,
  vagaRepositorio,
  logRepositorio,
  metricaRepositorio,
  notificacaoRepositorio,
  core,
} from "@/server/api/deps";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

export const vagaRouter = router({
  listarPublicas: publicProcedure.input(listarVagasSchema).query(async ({ ctx, input }) => {
    return vagaRepositorio.listarPublicadas(ctx.db, input);
  }),

  obterDetalhe: publicProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const vaga = await vagaRepositorio.buscarPorId(ctx.db, input.id);
      if (!vaga) throw new TRPCError({ code: "NOT_FOUND" });
      return {
        id: vaga.id,
        titulo: vaga.titulo,
        descricao: vaga.descricao,
        valorCentavos: vaga.valorCentavos,
        turno: vaga.turno,
        dataInicio: vaga.dataInicio,
        dataFim: vaga.dataFim,
        cargaHorariaHoras: vaga.cargaHorariaHoras,
        categoria: vaga.categoria,
        municipio: vaga.municipio,
        bairro: vaga.bairro,
        estado: vaga.estado,
        publicadaEm: vaga.publicadaEm,
        estabelecimento: {
          id: vaga.estabelecimento.id,
          nomeFantasia: vaga.estabelecimento.nomeFantasia,
          ramo: vaga.estabelecimento.ramo,
          notaMedia: vaga.estabelecimento.notaMedia,
          totalAvaliacoes: vaga.estabelecimento.totalAvaliacoes,
        },
      };
    }),

  minhas: procedimentoEstabelecimento.query(async ({ ctx }) => {
    return vagaRepositorio.listarPorEstabelecimento(ctx.db, ctx.estabelecimentoId);
  }),

  criar: procedimentoEstabelecimento
    .input(criarVagaSchema)
    .mutation(async ({ ctx, input }) => {
      if (!ctx.perfilVerificado) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Perfil não verificado" });
      }

      return await ctx.db.$transaction(async (tx) => {
        const vagaCriada = await tx.vaga.create({
          data: {
            ...input,
            estabelecimentoId: ctx.estabelecimentoId,
            estado: EstadoVaga.RASCUNHO as any,
          },
        });
        const vaga = { ...vagaCriada, estado: vagaCriada.estado as unknown as EstadoVaga };

        const cfg = await configuracaoRepositorio.buscarTodas(tx as any);
        const decisao = core.vaga.publicar({
          agora: ctx.agora,
          vaga,
          estabelecimentoUsuarioId: ctx.session!.usuarioId!,
        });

        if (!decisao.ok) throw new TRPCError({ code: "BAD_REQUEST", message: decisao.motivo });

        let vagaAtualizada: typeof vaga = vaga;
        if (decisao.efeitosVaga && decisao.efeitosVaga.length > 0) {
          for (const ef of decisao.efeitosVaga) {
            const updated = await tx.vaga.update({ where: { id: ef.vagaId }, data: ef.atualizar });
            vagaAtualizada = { ...updated, estado: updated.estado as unknown as EstadoVaga };
          }
        }
        if (decisao.transicoes) {
          await logRepositorio.registrar(tx as any, decisao.transicoes);
        }
        await metricaRepositorio.registrar(tx as any, "vaga_publicada", {
          vagaId: vaga.id,
          usuarioId: ctx.session!.usuarioId!,
          estabelecimentoId: ctx.estabelecimentoId,
          dados: { categoriaId: input.categoriaId, valorCentavos: input.valorCentavos },
        });
        await tx.perfilEstabelecimento.update({
          where: { id: ctx.estabelecimentoId },
          data: { vagasPublicadas: { increment: 1 } },
        });

        return vagaAtualizada;
      });
    }),

  cancelar: procedimentoEstabelecimento
    .input(z.object({ vagaId: z.string().cuid(), motivo: z.string().max(200).optional() }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.$transaction(async (tx) => {
        const vagaRaw = await vagaRepositorio.buscarParaAtualizar(tx as any, input.vagaId);
        if (!vagaRaw) throw new TRPCError({ code: "NOT_FOUND" });
        if (vagaRaw.estabelecimentoId !== ctx.estabelecimentoId) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
        const vaga = { ...vagaRaw, estado: vagaRaw.estado as unknown as EstadoVaga };

        const decisao = core.vaga.cancelar({
          agora: ctx.agora,
          vaga,
          motivo: input.motivo,
          estabelecimentoUsuarioId: ctx.session!.usuarioId!,
          canceladoPor: AutorAcao.ESTABELECIMENTO,
        });
        if (!decisao.ok) throw new TRPCError({ code: "BAD_REQUEST", message: decisao.motivo });

        if (decisao.efeitosVaga) {
          for (const ef of decisao.efeitosVaga) {
            await tx.vaga.update({ where: { id: ef.vagaId }, data: ef.atualizar });
          }
        }
        if (decisao.transicoes) {
          await logRepositorio.registrar(tx as any, decisao.transicoes);
        }

        return true;
      });
    }),
});
