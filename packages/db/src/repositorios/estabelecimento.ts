import type { PrismaClient, Prisma } from "@prisma/client";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export const estabelecimentoRepositorio = {
  async buscarPorUsuarioId(tx: Tx, usuarioId: string) {
    return tx.perfilEstabelecimento.findUnique({
      where: { usuarioId },
      include: { municipio: true, bairro: true },
    });
  },

  async buscarPorId(tx: Tx, id: string) {
    return tx.perfilEstabelecimento.findUnique({
      where: { id },
      include: { municipio: true, bairro: true },
    });
  },

  async criar(tx: Tx, dados: Prisma.PerfilEstabelecimentoCreateInput) {
    return tx.perfilEstabelecimento.create({ data: dados });
  },

  async atualizar(tx: Tx, id: string, dados: Prisma.PerfilEstabelecimentoUpdateInput) {
    return tx.perfilEstabelecimento.update({ where: { id }, data: dados });
  },
};
