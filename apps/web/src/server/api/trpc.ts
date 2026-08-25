import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { prisma } from "@trampo/db";
import { TipoPerfil, AutorAcao } from "@trampo/shared";

export const createTRPCContext = async (opts: { headers: Headers }) => {
  const session = await auth();

  return {
    db: prisma,
    session,
    headers: opts.headers,
    agora: new Date(),
  };
};

export type Context = Awaited<ReturnType<typeof createTRPCContext>>;

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

const autenticado = t.middleware(({ ctx, next }) => {
  if (!ctx.session?.usuarioId) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({
    ctx: {
      ...ctx,
      session: { ...ctx.session, usuarioId: ctx.session.usuarioId },
    },
  });
});

export const procedimentoAutenticado = t.procedure.use(autenticado);

const perfilFreelancer = t.middleware(async ({ ctx, next }) => {
  if (!ctx.session?.usuarioId) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  const perfil = await ctx.db.perfilFreelancer.findUnique({
    where: { usuarioId: ctx.session.usuarioId },
    select: { id: true, usuario: { select: { tipoAtivo: true, emailVerificadoEm: true, telefoneVerificadoEm: true } } },
  });
  if (!perfil || perfil.usuario.tipoAtivo !== TipoPerfil.FREELANCER) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Perfil de freelancer obrigatório" });
  }
  const verificado = !!perfil.usuario.emailVerificadoEm && !!perfil.usuario.telefoneVerificadoEm;
  return next({
    ctx: { ...ctx, freelancerId: perfil.id, perfilVerificado: verificado, ator: AutorAcao.FREELANCER },
  });
});

export const procedimentoFreelancer = procedimentoAutenticado.use(perfilFreelancer);

const perfilEstabelecimento = t.middleware(async ({ ctx, next }) => {
  if (!ctx.session?.usuarioId) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  const perfil = await ctx.db.perfilEstabelecimento.findUnique({
    where: { usuarioId: ctx.session.usuarioId },
    select: { id: true, usuario: { select: { tipoAtivo: true, emailVerificadoEm: true, telefoneVerificadoEm: true } } },
  });
  if (!perfil || perfil.usuario.tipoAtivo !== TipoPerfil.ESTABELECIMENTO) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Perfil de estabelecimento obrigatório" });
  }
  const verificado = !!perfil.usuario.emailVerificadoEm && !!perfil.usuario.telefoneVerificadoEm;
  return next({
    ctx: { ...ctx, estabelecimentoId: perfil.id, perfilVerificado: verificado, ator: AutorAcao.ESTABELECIMENTO },
  });
});

export const procedimentoEstabelecimento = procedimentoAutenticado.use(perfilEstabelecimento);
