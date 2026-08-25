import type { PrismaClient, Prisma } from "@prisma/client";
import { EstadoVaga } from "@trampo/shared";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export const vagaRepositorio = {
  async buscarParaAtualizar(tx: Tx, vagaId: string) {
    return tx.vaga.findUnique({
      where: { id: vagaId },
      include: {
        estabelecimento: {
          select: { usuarioId: true, nomeFantasia: true, municipioId: true, bairroId: true },
        },
        candidaturas: true,
      },
    });
  },

  async buscarPorId(tx: Tx, vagaId: string) {
    return tx.vaga.findUnique({
      where: { id: vagaId },
      include: {
        categoria: true,
        municipio: true,
        bairro: true,
        estabelecimento: {
          select: { id: true, usuarioId: true, nomeFantasia: true, ramo: true, notaMedia: true, totalAvaliacoes: true },
        },
      },
    });
  },

  async listarPublicadas(
    tx: Tx,
    params: {
      categoriaId?: number;
      municipioId?: number;
      estado?: EstadoVaga[];
      pagina?: number;
      porPagina?: number;
    }
  ) {
    const { categoriaId, municipioId, estado, pagina = 1, porPagina = 20 } = params;

    const where: Prisma.VagaWhereInput = {
      estado: { in: estado ?? [EstadoVaga.PUBLICADA, EstadoVaga.EM_SELECAO] },
      ...(categoriaId ? { categoriaId } : {}),
      ...(municipioId ? { municipioId } : {}),
    };

    const [total, itens] = await Promise.all([
      tx.vaga.count({ where }),
      tx.vaga.findMany({
        where,
        include: {
          categoria: true,
          municipio: true,
          bairro: true,
          estabelecimento: {
            select: { id: true, nomeFantasia: true, ramo: true, notaMedia: true, totalAvaliacoes: true },
          },
        },
        orderBy: [{ publicadaEm: "desc" }, { criadoEm: "desc" }],
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
    ]);

    return { total, itens, pagina, porPagina };
  },

  async listarPorEstabelecimento(tx: Tx, estabelecimentoId: string) {
    return tx.vaga.findMany({
      where: { estabelecimentoId },
      include: { categoria: true, municipio: true, bairro: true },
      orderBy: [{ criadoEm: "desc" }],
    });
  },

  async criar(tx: Tx, dados: Prisma.VagaCreateInput) {
    return tx.vaga.create({ data: dados });
  },

  async atualizar(tx: Tx, vagaId: string, dados: Prisma.VagaUpdateInput) {
    return tx.vaga.update({ where: { id: vagaId }, data: dados });
  },
};
