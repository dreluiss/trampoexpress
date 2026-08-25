import { publicProcedure, procedimentoAutenticado, router } from "../trpc";
import {
  selecionarPerfilSchema,
  onboardingFreelancerEtapa1Schema,
  onboardingFreelancerEtapa2Schema,
  onboardingFreelancerEtapa3Schema,
  onboardingEstabelecimentoSchema,
  TipoPerfil,
  SituacaoCadastralCnpj,
} from "@trampo/shared";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

export const perfilRouter = router({
  meu: procedimentoAutenticado.query(async ({ ctx }) => {
    const usuario = await ctx.db.usuario.findUnique({
      where: { id: ctx.session!.usuarioId! },
      include: {
        perfilFreelancer: {
          include: { municipio: true, bairro: true, categorias: { include: { categoria: true } } },
        },
        perfilEstabelecimento: { include: { municipio: true, bairro: true } },
      },
    });
    if (!usuario) throw new TRPCError({ code: "NOT_FOUND" });
    return {
      id: usuario.id,
      email: usuario.email,
      emailVerificado: !!usuario.emailVerificadoEm,
      telefone: usuario.telefone,
      telefoneVerificado: !!usuario.telefoneVerificadoEm,
      tipoAtivo: usuario.tipoAtivo,
      perfilFreelancer: usuario.perfilFreelancer,
      perfilEstabelecimento: usuario.perfilEstabelecimento,
    };
  }),

  selecionarPerfil: procedimentoAutenticado
    .input(selecionarPerfilSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.usuario.update({
        where: { id: ctx.session!.usuarioId! },
        data: { tipoAtivo: input.tipoAtivo },
        select: { tipoAtivo: true },
      });
    }),

  freelancerEtapa1: procedimentoAutenticado
    .input(onboardingFreelancerEtapa1Schema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.$transaction(async (tx) => {
        if (input.telefone) {
          await tx.usuario.update({
            where: { id: ctx.session!.usuarioId! },
            data: {
              telefone: input.telefone,
              telefoneVerificadoEm: new Date(),
            },
          });
        }
        return tx.perfilFreelancer.upsert({
          where: { usuarioId: ctx.session!.usuarioId! },
          create: {
            usuarioId: ctx.session!.usuarioId!,
            nomeCompleto: input.nomeCompleto,
            nomeExibicao: input.nomeExibicao,
            fotoUrl: input.fotoUrl ?? null,
            municipioId: 4201608,
            bairroId: 1,
          },
          update: {
            nomeCompleto: input.nomeCompleto,
            nomeExibicao: input.nomeExibicao,
            fotoUrl: input.fotoUrl ?? null,
          },
        });
      });
    }),

  onboardingFreelancerEtapa1: procedimentoAutenticado
    .input(onboardingFreelancerEtapa1Schema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.$transaction(async (tx) => {
        if (input.telefone) {
          await tx.usuario.update({
            where: { id: ctx.session!.usuarioId! },
            data: {
              telefone: input.telefone,
              telefoneVerificadoEm: new Date(),
            },
          });
        }
        return tx.perfilFreelancer.upsert({
          where: { usuarioId: ctx.session!.usuarioId! },
          create: {
            usuarioId: ctx.session!.usuarioId!,
            nomeCompleto: input.nomeCompleto,
            nomeExibicao: input.nomeExibicao,
            fotoUrl: input.fotoUrl ?? null,
            municipioId: 4201608,
            bairroId: 1,
          },
          update: {
            nomeCompleto: input.nomeCompleto,
            nomeExibicao: input.nomeExibicao,
            fotoUrl: input.fotoUrl ?? null,
          },
        });
      });
    }),

  freelancerEtapa2: procedimentoAutenticado
    .input(onboardingFreelancerEtapa2Schema)
    .mutation(async ({ ctx, input }) => {
      const perfil = await ctx.db.perfilFreelancer.findUnique({
        where: { usuarioId: ctx.session!.usuarioId! },
      });
      if (!perfil) throw new TRPCError({ code: "NOT_FOUND", message: "Complete a etapa 1 primeiro" });

      return ctx.db.$transaction(async (tx) => {
        await tx.freelancerCategoria.deleteMany({ where: { freelancerId: perfil.id } });
        await tx.freelancerCategoria.createMany({
          data: input.categorias.map((c) => ({
            freelancerId: perfil.id,
            categoriaId: c.categoriaId,
            nivel: c.nivel,
          })),
        });
        return true;
      });
    }),

  onboardingFreelancerEtapa2: procedimentoAutenticado
    .input(onboardingFreelancerEtapa2Schema)
    .mutation(async ({ ctx, input }) => {
      const perfil = await ctx.db.perfilFreelancer.findUnique({
        where: { usuarioId: ctx.session!.usuarioId! },
      });
      if (!perfil) throw new TRPCError({ code: "NOT_FOUND", message: "Complete a etapa 1 primeiro" });

      return ctx.db.$transaction(async (tx) => {
        await tx.freelancerCategoria.deleteMany({ where: { freelancerId: perfil.id } });
        await tx.freelancerCategoria.createMany({
          data: input.categorias.map((c) => ({
            freelancerId: perfil.id,
            categoriaId: c.categoriaId,
            nivel: c.nivel,
          })),
        });
        return true;
      });
    }),

  freelancerEtapa3: procedimentoAutenticado
    .input(onboardingFreelancerEtapa3Schema)
    .mutation(async ({ ctx, input }) => {
      const perfil = await ctx.db.perfilFreelancer.findUnique({
        where: { usuarioId: ctx.session!.usuarioId! },
      });
      if (!perfil) throw new TRPCError({ code: "NOT_FOUND", message: "Complete as etapas anteriores" });

      return ctx.db.$transaction(async (tx) => {
        await tx.perfilFreelancer.update({
          where: { id: perfil.id },
          data: {
            municipioId: input.municipioId,
            bairroId: input.bairroId,
            raioKm: input.raioKm,
          },
        });
        await tx.disponibilidade.deleteMany({ where: { freelancerId: perfil.id } });
        await tx.disponibilidade.createMany({
          data: input.disponibilidades.map((d) => ({
            freelancerId: perfil.id,
            diaSemana: d.diaSemana,
            turno: d.turno,
          })),
        });
        if (input.municipiosAdicionais && input.municipiosAdicionais.length > 0) {
          await tx.freelancerMunicipio.deleteMany({ where: { freelancerId: perfil.id } });
          await tx.freelancerMunicipio.createMany({
            data: input.municipiosAdicionais.map((m) => ({
              freelancerId: perfil.id,
              municipioId: m,
            })),
          });
        }
        return true;
      });
    }),

  onboardingFreelancerEtapa3: procedimentoAutenticado
    .input(onboardingFreelancerEtapa3Schema)
    .mutation(async ({ ctx, input }) => {
      const perfil = await ctx.db.perfilFreelancer.findUnique({
        where: { usuarioId: ctx.session!.usuarioId! },
      });
      if (!perfil) throw new TRPCError({ code: "NOT_FOUND", message: "Complete as etapas anteriores" });

      return ctx.db.$transaction(async (tx) => {
        await tx.perfilFreelancer.update({
          where: { id: perfil.id },
          data: {
            municipioId: input.municipioId,
            bairroId: input.bairroId,
            raioKm: input.raioKm,
          },
        });
        await tx.disponibilidade.deleteMany({ where: { freelancerId: perfil.id } });
        await tx.disponibilidade.createMany({
          data: input.disponibilidades.map((d) => ({
            freelancerId: perfil.id,
            diaSemana: d.diaSemana,
            turno: d.turno,
          })),
        });
        if (input.municipiosAdicionais && input.municipiosAdicionais.length > 0) {
          await tx.freelancerMunicipio.deleteMany({ where: { freelancerId: perfil.id } });
          await tx.freelancerMunicipio.createMany({
            data: input.municipiosAdicionais.map((m) => ({
              freelancerId: perfil.id,
              municipioId: m,
            })),
          });
        }
        return true;
      });
    }),

  estabelecimento: procedimentoAutenticado
    .input(onboardingEstabelecimentoSchema)
    .mutation(async ({ ctx, input }) => {
      let razaoSocial = input.nomeFantasia;
      let situacaoCadastral = SituacaoCadastralCnpj.ATIVA;
      let nomeFantasia = input.nomeFantasia;

      try {
        const res = await fetch(
          `https://brasilapi.com.br/api/cnpj/v1/${input.cnpj}`,
          { method: "GET" }
        );
        if (res.ok) {
          const dados = await res.json();
          razaoSocial = dados.razao_social || input.nomeFantasia;
          nomeFantasia = dados.nome_fantasia || input.nomeFantasia;
          const situacao = dados.descricao_situacao_cadastral?.toLowerCase() || "ativa";
          if (situacao.includes("ativa")) situacaoCadastral = SituacaoCadastralCnpj.ATIVA;
          else if (situacao.includes("susp")) situacaoCadastral = SituacaoCadastralCnpj.SUSPENSA;
          else if (situacao.includes("inapta")) situacaoCadastral = SituacaoCadastralCnpj.INAPTA;
          else if (situacao.includes("baixada")) situacaoCadastral = SituacaoCadastralCnpj.BAIXADA;
          else if (situacao.includes("nula")) situacaoCadastral = SituacaoCadastralCnpj.NULA;
        }
      } catch (e) {
        // Falha de rede não bloqueia o cadastro — apenas marca como ATIVA
      }

      if (situacaoCadastral !== SituacaoCadastralCnpj.ATIVA) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "CNPJ com situação cadastral inválida. Verifique e tente novamente.",
        });
      }

      return ctx.db.$transaction(async (tx) => {
        if (input.telefone) {
          await tx.usuario.update({
            where: { id: ctx.session!.usuarioId! },
            data: {
              telefone: input.telefone,
              telefoneVerificadoEm: new Date(),
              tipoAtivo: TipoPerfil.ESTABELECIMENTO,
            },
          });
        }
        return tx.perfilEstabelecimento.upsert({
          where: { usuarioId: ctx.session!.usuarioId! },
          create: {
            usuarioId: ctx.session!.usuarioId!,
            cnpj: input.cnpj,
            razaoSocial,
            nomeFantasia,
            situacaoCadastral,
            consultaCnpjEm: new Date(),
            ramo: input.ramo ?? null,
            municipioId: input.municipioId,
            bairroId: input.bairroId,
            logradouro: input.logradouro,
            numero: input.numero,
            complemento: input.complemento ?? null,
            cep: input.cep,
          },
          update: {
            cnpj: input.cnpj,
            razaoSocial,
            nomeFantasia,
            situacaoCadastral,
            consultaCnpjEm: new Date(),
            ramo: input.ramo ?? null,
            municipioId: input.municipioId,
            bairroId: input.bairroId,
            logradouro: input.logradouro,
            numero: input.numero,
            complemento: input.complemento ?? null,
            cep: input.cep,
          },
        });
      });
    }),

  onboardingEstabelecimento: procedimentoAutenticado
    .input(onboardingEstabelecimentoSchema)
    .mutation(async ({ ctx, input }) => {
      let razaoSocial = input.nomeFantasia;
      let situacaoCadastral = SituacaoCadastralCnpj.ATIVA;
      let nomeFantasia = input.nomeFantasia;

      try {
        const res = await fetch(
          `https://brasilapi.com.br/api/cnpj/v1/${input.cnpj}`,
          { method: "GET" }
        );
        if (res.ok) {
          const dados = await res.json();
          razaoSocial = dados.razao_social || input.nomeFantasia;
          nomeFantasia = dados.nome_fantasia || input.nomeFantasia;
          const situacao = dados.descricao_situacao_cadastral?.toLowerCase() || "ativa";
          if (situacao.includes("ativa")) situacaoCadastral = SituacaoCadastralCnpj.ATIVA;
          else if (situacao.includes("susp")) situacaoCadastral = SituacaoCadastralCnpj.SUSPENSA;
          else if (situacao.includes("inapta")) situacaoCadastral = SituacaoCadastralCnpj.INAPTA;
          else if (situacao.includes("baixada")) situacaoCadastral = SituacaoCadastralCnpj.BAIXADA;
          else if (situacao.includes("nula")) situacaoCadastral = SituacaoCadastralCnpj.NULA;
        }
      } catch (e) {
        // Falha de rede não bloqueia o cadastro — apenas marca como ATIVA
      }

      if (situacaoCadastral !== SituacaoCadastralCnpj.ATIVA) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "CNPJ com situação cadastral inválida. Verifique e tente novamente.",
        });
      }

      return ctx.db.$transaction(async (tx) => {
        if (input.telefone) {
          await tx.usuario.update({
            where: { id: ctx.session!.usuarioId! },
            data: {
              telefone: input.telefone,
              telefoneVerificadoEm: new Date(),
              tipoAtivo: TipoPerfil.ESTABELECIMENTO,
            },
          });
        }
        return tx.perfilEstabelecimento.upsert({
          where: { usuarioId: ctx.session!.usuarioId! },
          create: {
            usuarioId: ctx.session!.usuarioId!,
            cnpj: input.cnpj,
            razaoSocial,
            nomeFantasia,
            situacaoCadastral,
            consultaCnpjEm: new Date(),
            ramo: input.ramo ?? null,
            municipioId: input.municipioId,
            bairroId: input.bairroId,
            logradouro: input.logradouro,
            numero: input.numero,
            complemento: input.complemento ?? null,
            cep: input.cep,
          },
          update: {
            cnpj: input.cnpj,
            razaoSocial,
            nomeFantasia,
            situacaoCadastral,
            consultaCnpjEm: new Date(),
            ramo: input.ramo ?? null,
            municipioId: input.municipioId,
            bairroId: input.bairroId,
            logradouro: input.logradouro,
            numero: input.numero,
            complemento: input.complemento ?? null,
            cep: input.cep,
          },
        });
      });
    }),

  categorias: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.categoria.findMany({
      where: { ativa: true },
      orderBy: [{ grupo: "asc" }, { ordem: "asc" }],
    });
  }),

  listarCategorias: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.categoria.findMany({
      where: { ativa: true },
      orderBy: [{ grupo: "asc" }, { ordem: "asc" }],
    });
  }),

  municipios: publicProcedure
    .input(z.object({ uf: z.string().length(2).default("SC") }))
    .query(async ({ ctx, input }) => {
      return ctx.db.municipio.findMany({
        where: { uf: input.uf },
        orderBy: { nome: "asc" },
      });
    }),

  listarMunicipios: publicProcedure
    .input(z.object({ uf: z.string().length(2).default("SC") }))
    .query(async ({ ctx, input }) => {
      return ctx.db.municipio.findMany({
        where: { uf: input.uf },
        orderBy: { nome: "asc" },
      });
    }),

  bairros: publicProcedure
    .input(z.object({ municipioId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.bairro.findMany({
        where: { municipioId: input.municipioId },
        orderBy: { nome: "asc" },
      });
    }),

  listarBairros: publicProcedure
    .input(z.object({ municipioId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.bairro.findMany({
        where: { municipioId: input.municipioId },
        orderBy: { nome: "asc" },
      });
    }),
});
