export interface AvaliacaoSimples {
  id: string;
  estrelas: number;
  criadaEm: Date;
  liberadaEm: Date | null;
}

const QUANTIDADE_AVALIACOES_CALCULO = 20;
const PESO_90_DIAS = 1.5;
const LIMIAR_EXIBICAO = 3;

export interface ResultadoReputacao {
  notaMedia: number | null;
  totalAvaliacoes: number;
  exibivel: boolean;
  taxaComparecimento: number | null;
}

export function calcularReputacao(
  avaliacoes: AvaliacaoSimples[],
  totalConfirmacoes: number,
  totalFaltas: number
): ResultadoReputacao {
  const agora = new Date();
  const noventaDiasAtras = new Date(agora.getTime() - 90 * 24 * 60 * 60 * 1000);

  const liberadas = avaliacoes
    .filter((a) => a.liberadaEm !== null)
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime())
    .slice(0, QUANTIDADE_AVALIACOES_CALCULO);

  let somaPonderada = 0;
  let divisor = 0;

  for (const a of liberadas) {
    const peso = a.criadaEm >= noventaDiasAtras ? PESO_90_DIAS : 1;
    somaPonderada += a.estrelas * peso;
    divisor += peso;
  }

  const notaMedia = divisor > 0 ? Math.round((somaPonderada / divisor) * 100) / 100 : null;
  const totalAvaliacoes = liberadas.length;
  const exibivel = totalAvaliacoes >= LIMIAR_EXIBICAO;

  const totalComparecimentos = Math.max(0, totalConfirmacoes - totalFaltas);
  const denominadorComparecimento = totalConfirmacoes;
  const taxaComparecimento =
    denominadorComparecimento > 0
      ? Math.round((totalComparecimentos / denominadorComparecimento) * 10000) / 10000
      : null;

  return { notaMedia, totalAvaliacoes, exibivel, taxaComparecimento };
}

export function calcularLimiteCandidaturas(params: {
  totalComparecimentosConfirmados: number;
  notaMedia: number | null;
  totalAvaliacoes: number;
  restritoAte: Date | null;
  agora: Date;
  faltasInjustificadas60dias: number;
}): number {
  const {
    totalComparecimentosConfirmados,
    notaMedia,
    totalAvaliacoes,
    restritoAte,
    agora,
    faltasInjustificadas60dias,
  } = params;

  if (restritoAte && restritoAte > agora) return 1;
  if (faltasInjustificadas60dias >= 2) return 1;

  if (notaMedia !== null && notaMedia >= 4.5 && totalAvaliacoes >= 5) return 8;
  if (totalComparecimentosConfirmados >= 3) return 5;
  return 3;
}
