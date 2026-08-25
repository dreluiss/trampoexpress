import type { PrismaClient, Prisma } from "@prisma/client";
import { EstadoCandidatura } from "@trampo/shared";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export const candidaturaRepositorio = {
  async buscar(tx: Tx, vagaId: string, freelancerId: string) {
    return tx.candidatura.findUnique({
      where: { vagaId_freelancerId: { vagaId, freelancerId } },
      include: { freelancer: true, vaga: true },
    });
  },

  async buscarPorId(tx: Tx, candidaturaId: string) {
    return tx.candidatura.findUnique({
      where: { id: candidaturaId },
      include: { freelancer: true, vaga: true },
    });
  },

  async listarPorVaga(tx: Tx, vagaId: string) {
    return tx.candidatura.findMany({
      where: { vagaId },
      include: {
        freelancer: {
          include: {
            municipio: true,
            bairro: true,
            categorias: { include: { categoria: true } },
          },
        },
      },
      orderBy: [{ pontuacaoSnapshot: "desc" }, { interesseEm: "asc" }],
    });
  },

  async listarPorFreelancer(tx: Tx, freelancerId: string) {
    return tx.candidatura.findMany({
      where: { freelancerId },
      include: {
        vaga: {
          include: {
            categoria: true,
            municipio: true,
            bairro: true,
            estabelecimento: { select: { id: true, nomeFantasia: true, ramo: true } },
          },
        },
      },
      orderBy: [{ criadoEm: "desc" }],
    });
  },

  async listarComJanelaVencida(tx: Tx, agora: Date) {
    return tx.candidatura.findMany({
      where: {
        estado: { in: [EstadoCandidatura.SELECIONADO, EstadoCandidatura.PROMOCAO_PENDENTE] },
        janelaExpiraEm: { lte: agora },
      },
      include: { vaga: true, freelancer: true },
    });
  },

  async listarComContestacaoEncerrada(tx: Tx, agora: Date) {
    return tx.candidatura.findMany({
      where: {
        compareceu: { not: null },
        reputacaoAplicadaEm: null,
        contestacaoExpiraEm: { lte: agora },
        contestacao: null,
      },
      include: { vaga: true, freelancer: true },
    });
  },

  async criar(tx: Tx, dados: Prisma.CandidaturaCreateInput) {
    return tx.candidatura.create({ data: dados });
  },

  async aplicar(tx: Tx, efeitos: Prisma.CandidaturaUpdateArgs[]) {
    for (const efeito of efeitos) {
      await tx.candidatura.update(efeito);
    }
  },
};
