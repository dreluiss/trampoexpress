import type { PrismaClient, Prisma } from "@prisma/client";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export const usuarioRepositorio = {
  async buscarPorId(tx: Tx, id: string) {
    return tx.usuario.findUnique({
      where: { id },
      include: { perfilFreelancer: true, perfilEstabelecimento: true },
    });
  },

  async buscarPorAuthProviderId(tx: Tx, authProviderId: string) {
    return tx.usuario.findUnique({
      where: { authProviderId },
      include: { perfilFreelancer: true, perfilEstabelecimento: true },
    });
  },

  async buscarPorEmail(tx: Tx, email: string) {
    return tx.usuario.findUnique({
      where: { email },
      include: { perfilFreelancer: true, perfilEstabelecimento: true },
    });
  },

  async criar(tx: Tx, dados: Prisma.UsuarioCreateInput) {
    return tx.usuario.create({ data: dados });
  },

  async atualizar(tx: Tx, id: string, dados: Prisma.UsuarioUpdateInput) {
    return tx.usuario.update({ where: { id }, data: dados });
  },
};
