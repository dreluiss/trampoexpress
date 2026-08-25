import type { PrismaClient, Prisma } from "@prisma/client";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export const configuracaoRepositorio = {
  async buscarTodas(tx: Tx) {
    const rows = await tx.configuracao.findMany();
    return Object.fromEntries(rows.map((r) => [r.chave, r.valor])) as Record<string, string>;
  },

  async buscar(tx: Tx, chave: string) {
    const row = await tx.configuracao.findUnique({ where: { chave } });
    return row?.valor ?? null;
  },

  async atualizar(tx: Tx, chave: string, valor: string) {
    return tx.configuracao.upsert({
      where: { chave },
      update: { valor },
      create: { chave, valor },
    });
  },
};
