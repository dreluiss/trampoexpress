import type { PrismaClient, Prisma } from "@prisma/client";
import type { AutorAcao } from "@trampo/shared";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export interface TransicaoLog {
  entidade: "vaga" | "candidatura";
  entidadeId: string;
  de: string | null;
  para: string;
  motivo?: string | null;
  ator: AutorAcao;
  atorId?: string | null;
}

export const logRepositorio = {
  async registrar(tx: Tx, transicoes: TransicaoLog[]) {
    if (transicoes.length === 0) return;
    await tx.logTransicao.createMany({
      data: transicoes.map((t) => ({
        entidade: t.entidade,
        entidadeId: t.entidadeId,
        de: t.de,
        para: t.para,
        motivo: t.motivo ?? null,
        ator: t.ator,
        atorId: t.atorId ?? null,
      })),
    });
  },
};
