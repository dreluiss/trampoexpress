import { procedimentoAutenticado, publicProcedure, router } from "../trpc";
import { selecionarPerfilSchema, TipoPerfil } from "@trampo/shared";
import { z } from "zod";
import { signIn as authSignIn, signOut as authSignOut } from "@/auth";

export const authRouter = router({
  sessao: publicProcedure.query(async ({ ctx }) => {
    return ctx.session ?? null;
  }),

  csrf: publicProcedure.query(() => {
    return { ok: true };
  }),

  logout: procedimentoAutenticado.mutation(async () => {
    await authSignOut();
    return { ok: true };
  }),

  selecionarPerfil: procedimentoAutenticado
    .input(selecionarPerfilSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.usuario.update({
        where: { id: ctx.session!.usuarioId! },
        data: { tipoAtivo: input.tipoAtivo },
      });
    }),

  marcarOnboardingCompleto: procedimentoAutenticado
    .input(z.object({ tipo: z.nativeEnum(TipoPerfil) }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.usuario.update({
        where: { id: ctx.session!.usuarioId! },
        data: { tipoAtivo: input.tipo },
      });
    }),
});
