import type { Adapter } from "next-auth/adapters";
import type { PrismaClient } from "@prisma/client";
import { TipoPerfil } from "@trampo/shared";

export function TrampoExpressAuthAdapter(prisma: PrismaClient): Adapter {
  return {
    async createUser(user) {
      const data: Record<string, any> = {
        email: user.email,
        authProviderId: user.id,
        tipoAtivo: TipoPerfil.FREELANCER,
      };
      if (user.emailVerified) data.emailVerificadoEm = user.emailVerified;
      const u = await prisma.usuario.create({ data });
      return {
        id: u.id,
        email: u.email ?? "",
        emailVerified: u.emailVerificadoEm ?? null,
        name: null,
        image: null,
      };
    },

    async getUserById(id) {
      const u = await prisma.usuario.findUnique({
        where: { id },
        include: {
          perfilFreelancer: { select: { nomeCompleto: true, fotoUrl: true } },
          perfilEstabelecimento: { select: { nomeFantasia: true } },
        },
      });
      if (!u) return null;
      const name =
        u.perfilFreelancer?.nomeCompleto ??
        u.perfilEstabelecimento?.nomeFantasia ??
        null;
      const image = u.perfilFreelancer?.fotoUrl ?? null;
      return {
        id: u.id,
        email: u.email ?? "",
        emailVerified: u.emailVerificadoEm ?? null,
        name,
        image,
      };
    },

    async getUserByEmail(email) {
      const u = await prisma.usuario.findUnique({
        where: { email },
        include: {
          perfilFreelancer: { select: { nomeCompleto: true, fotoUrl: true } },
          perfilEstabelecimento: { select: { nomeFantasia: true } },
        },
      });
      if (!u) return null;
      const name =
        u.perfilFreelancer?.nomeCompleto ??
        u.perfilEstabelecimento?.nomeFantasia ??
        null;
      const image = u.perfilFreelancer?.fotoUrl ?? null;
      return {
        id: u.id,
        email: u.email ?? "",
        emailVerified: u.emailVerificadoEm ?? null,
        name,
        image,
      };
    },

    async getUserByAccount({ providerAccountId }) {
      const u = await prisma.usuario.findUnique({
        where: { authProviderId: providerAccountId },
        include: {
          perfilFreelancer: { select: { nomeCompleto: true, fotoUrl: true } },
          perfilEstabelecimento: { select: { nomeFantasia: true } },
        },
      });
      if (!u) return null;
      const name =
        u.perfilFreelancer?.nomeCompleto ??
        u.perfilEstabelecimento?.nomeFantasia ??
        null;
      const image = u.perfilFreelancer?.fotoUrl ?? null;
      return {
        id: u.id,
        email: u.email ?? "",
        emailVerified: u.emailVerificadoEm ?? null,
        name,
        image,
      };
    },

    async updateUser(user) {
      const data: Record<string, any> = {};
      if (user.email !== undefined) data.email = user.email;
      if (user.emailVerified !== undefined) data.emailVerificadoEm = user.emailVerified;
      const u = await prisma.usuario.update({ where: { id: user.id }, data });
      return {
        id: u.id,
        email: u.email ?? "",
        emailVerified: u.emailVerificadoEm ?? null,
        name: null,
        image: null,
      };
    },

    async linkAccount(account) {
      await prisma.usuario.update({
        where: { id: account.userId },
        data: { authProviderId: account.providerAccountId },
      });
      return account as any;
    },

    async unlinkAccount({ providerAccountId }) {
      const u = await prisma.usuario.findUnique({
        where: { authProviderId: providerAccountId },
      });
      if (u) {
        await prisma.usuario.update({
          where: { id: u.id },
          data: { authProviderId: null },
        });
      }
      return;
    },

    async createSession() {
      return Promise.resolve(null as any);
    },

    async getSessionAndUser() {
      return Promise.resolve(null);
    },

    async updateSession() {
      return Promise.resolve(null);
    },

    async deleteSession() {
      return Promise.resolve(null);
    },

    async createVerificationToken() {
      return Promise.resolve(null as any);
    },

    async useVerificationToken() {
      return Promise.resolve(null);
    },
  };
}
