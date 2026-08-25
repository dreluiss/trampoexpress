import type { PrismaClient, Prisma } from "@prisma/client";
import { EstadoVaga } from "@trampo/shared";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export const avaliacaoRepositorio = {
  async buscar(tx: Tx, vagaId: string, avaliadorId: string) {
    return tx.avaliacao.findUnique({
      where: { vagaId_avaliadorId: { vagaId, avaliadorId } },
    });
  },

  async listarPendentesLiberacao(tx: Tx, agora: Date, prazoDias: number) {
    const prazoMs = prazoDias * 24 * 60 * 60 * 1000;
    const limite = new Date(agora.getTime() - prazoMs);

    const avaliacoes = await tx.avaliacao.findMany({
      where: { liberadaEm: null, criadaEm: { lte: limite } },
      include: { vaga: true },
    });

    const vagas = [...new Set(avaliacoes.map((a) => a.vagaId))];
    const resultado: typeof avaliacoes = [];

    for (const a of avaliacoes) {
      const parVaga = avaliacoes.filter((x) => x.vagaId === a.vagaId);
      const temAmbos = parVaga.length === 2;
      const vagaConcluida = a.vaga.estado === EstadoVaga.CONCLUIDA;
      if ((temAmbos || vagaConcluida) && !resultado.find((r) => r.id === a.id)) {
        resultado.push(a);
      }
    }

    return resultado;
  },

  async criar(tx: Tx, dados: Prisma.AvaliacaoCreateInput) {
    return tx.avaliacao.create({ data: dados });
  },

  async liberar(tx: Tx, ids: string[], quando: Date) {
    if (ids.length === 0) return;
    await tx.avaliacao.updateMany({
      where: { id: { in: ids } },
      data: { liberadaEm: quando },
    });
  },

  async listarRecebidas(tx: Tx, avaliadoId: string) {
    return tx.avaliacao.findMany({
      where: { avaliadoId, liberadaEm: { not: null } },
      include: { avaliador: { include: { perfilFreelancer: true, perfilEstabelecimento: true } } },
      orderBy: [{ criadaEm: "desc" }],
      take: 50,
    });
  },
};
