import { EstadoVaga, AutorAcao, EstadoCandidatura, PapelCandidatura } from "@trampo/shared";
import type { Vaga } from "@trampo/shared";
import type { EfeitoVaga, TransicaoLog, NotificacaoCriar } from "./candidatura";

export type ErroVaga =
  | "ESTADO_NAO_PERMITE_PUBLICACAO"
  | "ESTADO_NAO_PERMITE_CANCELAMENTO"
  | "ESTADO_TERMINAL_NAO_REVERTE";

export interface DecisaoVaga<E = never> {
  ok: boolean;
  motivo?: ErroVaga | E;
  efeitosVaga?: EfeitoVaga[];
  transicoes?: TransicaoLog[];
  notificacoes?: NotificacaoCriar[];
}

export const TRANSICOES_VAGA_PERMITIDAS: Record<EstadoVaga, EstadoVaga[]> = {
  [EstadoVaga.RASCUNHO]: [EstadoVaga.PUBLICADA, EstadoVaga.CANCELADA],
  [EstadoVaga.PUBLICADA]: [EstadoVaga.EM_SELECAO, EstadoVaga.CONFIRMADA, EstadoVaga.CANCELADA],
  [EstadoVaga.EM_SELECAO]: [EstadoVaga.CONFIRMADA, EstadoVaga.PUBLICADA, EstadoVaga.CANCELADA],
  [EstadoVaga.CONFIRMADA]: [EstadoVaga.EM_ANDAMENTO, EstadoVaga.CANCELADA],
  [EstadoVaga.EM_ANDAMENTO]: [EstadoVaga.CONCLUIDA, EstadoVaga.CANCELADA],
  [EstadoVaga.CONCLUIDA]: [],
  [EstadoVaga.CANCELADA]: [],
};

export function transicaoSuportada(de: EstadoVaga, para: EstadoVaga): boolean {
  return TRANSICOES_VAGA_PERMITIDAS[de]?.includes(para) ?? false;
}

export interface PublicarParams {
  agora: Date;
  vaga: Pick<Vaga, "id" | "estado">;
  estabelecimentoUsuarioId: string;
  temPrimeiraCandidatura?: boolean;
}

export function publicar(params: PublicarParams): DecisaoVaga {
  const { agora, vaga, estabelecimentoUsuarioId } = params;

  if (vaga.estado !== EstadoVaga.RASCUNHO) {
    return { ok: false, motivo: "ESTADO_NAO_PERMITE_PUBLICACAO" };
  }

  const proximoEstado = params.temPrimeiraCandidatura ? EstadoVaga.EM_SELECAO : EstadoVaga.PUBLICADA;

  return {
    ok: true,
    efeitosVaga: [
      {
        vagaId: vaga.id,
        atualizar: { estado: proximoEstado, publicadaEm: agora },
      },
    ],
    transicoes: [
      {
        entidade: "vaga",
        entidadeId: vaga.id,
        de: vaga.estado,
        para: proximoEstado,
        motivo: "Vaga publicada",
        ator: AutorAcao.ESTABELECIMENTO,
        atorId: estabelecimentoUsuarioId,
      },
    ],
  };
}

export interface CancelarVagaParams {
  agora: Date;
  vaga: Pick<Vaga, "id" | "estado">;
  motivo?: string | null;
  estabelecimentoUsuarioId: string;
  canceladoPor: AutorAcao;
}

export function cancelar(params: CancelarVagaParams): DecisaoVaga {
  const { agora, vaga, motivo, estabelecimentoUsuarioId, canceladoPor } = params;

  if (vaga.estado === EstadoVaga.CONCLUIDA || vaga.estado === EstadoVaga.CANCELADA) {
    return { ok: false, motivo: "ESTADO_NAO_PERMITE_CANCELAMENTO" };
  }

  return {
    ok: true,
    efeitosVaga: [
      {
        vagaId: vaga.id,
        atualizar: {
          estado: EstadoVaga.CANCELADA,
          canceladaEm: agora,
          canceladaPor: canceladoPor,
          motivoCancelamento: motivo ?? null,
        },
      },
    ],
    transicoes: [
      {
        entidade: "vaga",
        entidadeId: vaga.id,
        de: vaga.estado,
        para: EstadoVaga.CANCELADA,
        motivo: motivo ?? "Cancelada",
        ator: canceladoPor,
        atorId: canceladoPor === AutorAcao.ESTABELECIMENTO ? estabelecimentoUsuarioId : undefined,
      },
    ],
  };
}

export interface AvancarCicloParams {
  agora: Date;
  vaga: Pick<Vaga, "id" | "estado" | "dataInicio" | "dataFim">;
}

export function avancarCiclo(params: AvancarCicloParams): DecisaoVaga {
  const { agora, vaga } = params;

  if (vaga.estado === EstadoVaga.CONFIRMADA && vaga.dataInicio <= agora) {
    return {
      ok: true,
      efeitosVaga: [{ vagaId: vaga.id, atualizar: { estado: EstadoVaga.EM_ANDAMENTO } }],
      transicoes: [
        {
          entidade: "vaga",
          entidadeId: vaga.id,
          de: vaga.estado,
          para: EstadoVaga.EM_ANDAMENTO,
          motivo: "Data de início alcançada",
          ator: AutorAcao.SISTEMA,
        },
      ],
    };
  }

  if (vaga.estado === EstadoVaga.EM_ANDAMENTO && vaga.dataFim <= agora) {
    return {
      ok: true,
      efeitosVaga: [
        { vagaId: vaga.id, atualizar: { estado: EstadoVaga.CONCLUIDA, concluidaEm: agora } },
      ],
      transicoes: [
        {
          entidade: "vaga",
          entidadeId: vaga.id,
          de: vaga.estado,
          para: EstadoVaga.CONCLUIDA,
          motivo: "Data de fim alcançada",
          ator: AutorAcao.SISTEMA,
        },
      ],
    };
  }

  return { ok: true };
}

export function transitarParaEmSelecao(
  agora: Date,
  vaga: Pick<Vaga, "id" | "estado">,
  estabelecimentoUsuarioId: string
): DecisaoVaga {
  if (vaga.estado !== EstadoVaga.PUBLICADA) {
    return { ok: true };
  }
  return {
    ok: true,
    efeitosVaga: [{ vagaId: vaga.id, atualizar: { estado: EstadoVaga.EM_SELECAO } }],
    transicoes: [
      {
        entidade: "vaga",
        entidadeId: vaga.id,
        de: vaga.estado,
        para: EstadoVaga.EM_SELECAO,
        motivo: "Primeira candidatura registrada",
        ator: AutorAcao.SISTEMA,
      },
    ],
  };
}
