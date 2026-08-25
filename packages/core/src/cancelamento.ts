import { calcularPenalidadeCancelamento } from "./candidatura";
import { AutorAcao, EstadoCandidatura } from "@trampo/shared";
import type { EfeitoCandidatura, TransicaoLog } from "./candidatura";

export interface PenalidadeCancelamento {
  categoria: "SEM_PENALIDADE" | "LEVE" | "GRAVE";
  ajusteComparecimento: number;
  ajusteFaltas: number;
}

export function calcularAjustesCancelamento(
  agora: Date,
  dataInicioVaga: Date
): PenalidadeCancelamento {
  const categoria = calcularPenalidadeCancelamento(agora, dataInicioVaga);

  switch (categoria) {
    case "SEM_PENALIDADE":
      return { categoria, ajusteComparecimento: 0, ajusteFaltas: 0 };
    case "LEVE":
      return { categoria, ajusteComparecimento: 0, ajusteFaltas: 0 };
    case "GRAVE":
      return { categoria, ajusteComparecimento: -1, ajusteFaltas: 1 };
  }
}

export interface AplicarEfeitoCancelamentoParams {
  agora: Date;
  candidaturaId: string;
  estadoAnterior: EstadoCandidatura;
  categoria: PenalidadeCancelamento["categoria"];
  usuarioId: string;
}

export function montarEfeitosCancelamento(params: AplicarEfeitoCancelamentoParams): {
  efeitos: EfeitoCandidatura[];
  transicoes: TransicaoLog[];
} {
  const { agora, candidaturaId, estadoAnterior, categoria, usuarioId } = params;

  const efeitos: EfeitoCandidatura[] = [
    {
      candidaturaId,
      atualizar: {
        estado: EstadoCandidatura.CANCELADO,
        canceladoEm: agora,
        janelaExpiraEm: null,
      },
    },
  ];

  const transicoes: TransicaoLog[] = [
    {
      entidade: "candidatura",
      entidadeId: candidaturaId,
      de: estadoAnterior,
      para: EstadoCandidatura.CANCELADO,
      motivo: `Cancelamento ${categoria.toLowerCase()} pelo freelancer`,
      ator: AutorAcao.FREELANCER,
      atorId: usuarioId,
    },
  ];

  return { efeitos, transicoes };
}
