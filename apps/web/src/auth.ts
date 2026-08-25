import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@trampo/db";
import { env } from "@/env";
import { TipoPerfil } from "@trampo/shared";
import { z } from "zod";

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma as any),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    newUser: "/escolher-perfil",
  },
  providers: [
    Google({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (trigger === "update" && session?.usuarioId) {
        token.usuarioId = session.usuarioId;
        token.tipoPerfil = session.tipoPerfil;
        token.onboardingCompleto = session.onboardingCompleto;
      }
      if (user) {
        const u = await prisma.usuario.findUnique({
          where: { email: user.email ?? "" },
          select: {
            id: true,
            tipoAtivo: true,
            perfilFreelancer: { select: { id: true } },
            perfilEstabelecimento: { select: { id: true } },
          },
        });
        if (u) {
          token.usuarioId = u.id;
          token.tipoPerfil = u.tipoAtivo;
          token.onboardingCompleto =
            u.tipoAtivo === TipoPerfil.FREELANCER
              ? !!u.perfilFreelancer
              : !!u.perfilEstabelecimento;
        }
      }
      return token;
    },
    async session({ session, token }) {
      (session as any).usuarioId = token.usuarioId as string | undefined;
      (session as any).tipoPerfil = token.tipoPerfil as TipoPerfil | undefined;
      (session as any).onboardingCompleto = token.onboardingCompleto as boolean;
      return session;
    },
  },
  events: {
    createUser: async (message) => {
      const email = message.user.email;
      const authProviderId = message.user.id;
      const usuarioExistente = await prisma.usuario.findUnique({
        where: { email: email ?? "" },
      });
      if (!usuarioExistente && email && authProviderId) {
        const emailVerified = (message.user as any).emailVerified as Date | undefined;
        await prisma.usuario.upsert({
          where: { authProviderId },
          update: {},
          create: {
            authProviderId,
            email,
            emailVerificadoEm: emailVerified ?? new Date(),
            tipoAtivo: TipoPerfil.FREELANCER,
          },
        });
      } else if (usuarioExistente && !usuarioExistente.authProviderId && authProviderId) {
        await prisma.usuario.update({
          where: { id: usuarioExistente.id },
          data: { authProviderId },
        });
      }
    },
  },
});

declare module "next-auth" {
  interface Session {
    usuarioId?: string;
    tipoPerfil?: TipoPerfil;
    onboardingCompleto?: boolean;
  }
  interface JWT {
    usuarioId?: string;
    tipoPerfil?: TipoPerfil;
    onboardingCompleto?: boolean;
  }
}
