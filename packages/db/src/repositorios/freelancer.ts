import type { PrismaClient, Prisma } from "@prisma/client";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export const freelancerRepositorio = {
  async buscarPorUsuarioId(tx: Tx, usuarioId: string) {
    return tx.perfilFreelancer.findUnique({
      where: { usuarioId },
      include: {
        municipio: true,
        bairro: true,
        categorias: { include: { categoria: true } },
        disponibilidades: true,
        municipiosAdicionais: { include: { municipio: true } },
      },
    });
  },

  async buscarPorId(tx: Tx, id: string) {
    return tx.perfilFreelancer.findUnique({
      where: { id },
      include: {
        municipio: true,
        bairro: true,
        categorias: { include: { categoria: true } },
        disponibilidades: true,
      },
    });
  },

  async criar(tx: Tx, dados: Prisma.PerfilFreelancerCreateInput) {
    return tx.perfilFreelancer.create({ data: dados });
  },

  async atualizar(tx: Tx, id: string, dados: Prisma.PerfilFreelancerUpdateInput) {
    return tx.perfilFreelancer.update({ where: { id }, data: dados });
  },

  async listarCompativeis(tx: Tx, params: { categoriaId: number; municipioId: number; bairroId?: number }) {
    const { categoriaId, municipioId, bairroId } = params;
    return tx.perfilFreelancer.findMany({
      where: {
        usuario: { ativo: true, emailVerificadoEm: { not: null }, telefoneVerificadoEm: { not: null } },
        categorias: { some: { categoriaId } },
        OR: [{ municipioId }, { municipiosAdicionais: { some: { municipioId } } }],
        restritoAte: { not: { gt: new Date() } },
      },
      include: {
        municipio: true,
        bairro: true,
        categorias: { include: { categoria: true } },
        disponibilidades: true,
        parcerias: true,
      },
    });
  },

  async contarCandidaturasAtivas(tx: Tx, freelancerId: string) {
    return tx.candidatura.count({
      where: {
        freelancerId,
        estado: {
          in: [
            "CONVIDADO",
            "INTERESSE",
            "SELECIONADO",
            "CONFIRMADO",
            "PROMOCAO_PENDENTE",
          ],
        },
      },
    });
  },
};
