import { CHAVES_CONFIGURACAO } from "@trampo/shared";

export interface ConfigRanking {
  [CHAVES_CONFIGURACAO.RANKING_PESO_PARCERIA]: number;
  [CHAVES_CONFIGURACAO.RANKING_PESO_COMPARECIMENTO]: number;
  [CHAVES_CONFIGURACAO.RANKING_PESO_REPUTACAO]: number;
  [CHAVES_CONFIGURACAO.RANKING_PESO_CATEGORIA]: number;
  [CHAVES_CONFIGURACAO.RANKING_PESO_PROXIMIDADE]: number;
  [CHAVES_CONFIGURACAO.COLD_START_NOTA_NEUTRA]: number;
  [CHAVES_CONFIGURACAO.COLD_START_CANDIDATURAS_BONUS]: number;
}

export interface CandidatoRanking {
  freelancerId: string;
  temParceria: boolean;
  taxaComparecimento: number | null;
  notaMedia: number | null;
  totalAvaliacoes: number;
  categoriasComuns: number;
  distanciaKm: number | null;
  candidaturaId?: string;
  dataPublicacao?: Date;
}

export interface CandidatoPontuado {
  freelancerId: string;
  pontuacao: number;
  coldStart: boolean;
  detalhe: {
    parceria: number;
    comparecimento: number;
    reputacao: number;
    categoria: number;
    proximidade: number;
  };
}

export function pontuarCandidato(
  candidato: CandidatoRanking,
  config: ConfigRanking
): CandidatoPontuado {
  const coldStart = candidato.totalAvaliacoes < 3;
  const notaEfetiva = coldStart
    ? Number(config[CHAVES_CONFIGURACAO.COLD_START_NOTA_NEUTRA])
    : candidato.notaMedia ?? Number(config[CHAVES_CONFIGURACAO.COLD_START_NOTA_NEUTRA]);

  const notaNormalizada = Math.max(1, Math.min(5, notaEfetiva));
  const reputacaoNorm = (notaNormalizada - 1) / 4;

  const comparecimentoNorm =
    candidato.taxaComparecimento !== null
      ? Math.max(0, Math.min(1, candidato.taxaComparecimento))
      : coldStart
      ? 0.5
      : 0.3;

  const categoriaNorm = Math.min(1, candidato.categoriasComuns / 2);

  const distanciaNorm =
    candidato.distanciaKm !== null
      ? Math.max(0, 1 - candidato.distanciaKm / 50)
      : 0.3;

  const pesoParceria = config[CHAVES_CONFIGURACAO.RANKING_PESO_PARCERIA];
  const pesoComparecimento = config[CHAVES_CONFIGURACAO.RANKING_PESO_COMPARECIMENTO];
  const pesoReputacao = config[CHAVES_CONFIGURACAO.RANKING_PESO_REPUTACAO];
  const pesoCategoria = config[CHAVES_CONFIGURACAO.RANKING_PESO_CATEGORIA];
  const pesoProximidade = config[CHAVES_CONFIGURACAO.RANKING_PESO_PROXIMIDADE];

  const ptsParceria = candidato.temParceria ? pesoParceria : 0;
  const ptsComparecimento = pesoComparecimento * comparecimentoNorm;
  const ptsReputacao = pesoReputacao * reputacaoNorm;
  const ptsCategoria = pesoCategoria * categoriaNorm;
  const ptsProximidade = pesoProximidade * distanciaNorm;

  const pontuacao =
    ptsParceria + ptsComparecimento + ptsReputacao + ptsCategoria + ptsProximidade;

  return {
    freelancerId: candidato.freelancerId,
    pontuacao,
    coldStart,
    detalhe: {
      parceria: ptsParceria,
      comparecimento: ptsComparecimento,
      reputacao: ptsReputacao,
      categoria: ptsCategoria,
      proximidade: ptsProximidade,
    },
  };
}

export function ordenarCandidatos(
  candidatos: CandidatoRanking[],
  config: ConfigRanking
): CandidatoPontuado[] {
  return candidatos
    .map((c) => ({
      ...pontuarCandidato(c, config),
      dataPublicacao: c.dataPublicacao,
    }))
    .sort((a, b) => {
      if (b.pontuacao !== a.pontuacao) return b.pontuacao - a.pontuacao;
      if (a.coldStart !== b.coldStart) return a.coldStart ? -1 : 1;
      if (a.dataPublicacao && b.dataPublicacao) {
        return b.dataPublicacao.getTime() - a.dataPublicacao.getTime();
      }
      return 0;
    });
}

export function pesoMaximoPossivel(config: ConfigRanking): number {
  return (
    config[CHAVES_CONFIGURACAO.RANKING_PESO_PARCERIA] +
    config[CHAVES_CONFIGURACAO.RANKING_PESO_COMPARECIMENTO] +
    config[CHAVES_CONFIGURACAO.RANKING_PESO_REPUTACAO] +
    config[CHAVES_CONFIGURACAO.RANKING_PESO_CATEGORIA] +
    config[CHAVES_CONFIGURACAO.RANKING_PESO_PROXIMIDADE]
  );
}
