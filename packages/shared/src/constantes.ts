export const VALORES_RAIO_KM = [5, 10, 20, 50, 100] as const;
export type RaioKm = (typeof VALORES_RAIO_KM)[number];

export const DIAS_SEMANA = [0, 1, 2, 3, 4, 5, 6] as const;
export type DiaSemana = (typeof DIAS_SEMANA)[number];

export const LIMITE_CANDIDATURAS = {
  NOVO: 3,
  COM_3_COMPARECIMENTOS: 5,
  NOTA_ALTA: 8,
  RESTRITO: 1,
} as const;

export const CHAVES_CONFIGURACAO = {
  COBRANCA_ATIVA: "cobranca_ativa",
  JANELA_SELECAO_MINUTOS: "janela_selecao_minutos",
  JANELA_PROMOCAO_MINUTOS: "janela_promocao_minutos",
  CASCATA_MAX_ONDAS: "cascata_max_ondas",
  CONTESTACAO_HORAS: "contestacao_horas",
  PRAZO_AVALIACAO_DIAS: "prazo_avaliacao_dias",
  RANKING_PESO_PARCERIA: "ranking_peso_parceria",
  RANKING_PESO_COMPARECIMENTO: "ranking_peso_comparecimento",
  RANKING_PESO_REPUTACAO: "ranking_peso_reputacao",
  RANKING_PESO_CATEGORIA: "ranking_peso_categoria",
  RANKING_PESO_PROXIMIDADE: "ranking_peso_proximidade",
  COLD_START_NOTA_NEUTRA: "cold_start_nota_neutra",
  COLD_START_CANDIDATURAS_BONUS: "cold_start_candidaturas_bonus",
} as const;

export const TIPO_EVENTO_METRICA = {
  VAGA_PUBLICADA: "vaga_publicada",
  PRIMEIRO_INTERESSE: "primeiro_interesse",
  ACEITE_MUTUO: "aceite_mutuo",
  COMPARECIMENTO_REGISTRADO: "comparecimento_registrado",
  AVALIACAO_ENVIADA: "avaliacao_enviada",
  CANDIDATURA_CRIADA: "candidatura_criada",
  SELECAO_REALIZADA: "selecao_realizada",
} as const;

export const VALOR_MINIMO_VAGA_CENTAVOS = 1;
export const VALOR_MAXIMO_VAGA_CENTAVOS = 10_000_000;
export const CARGA_HORARIA_MAX_HORAS = 744;

export const JANELA_48H_MS = 48 * 60 * 60 * 1000;
export const PRAZO_7_DIAS_MS = 7 * 24 * 60 * 60 * 1000;

export const TERRITORIO_BRASIL = {
  LAT_MIN: -34.0,
  LAT_MAX: 6.0,
  LNG_MIN: -74.5,
  LNG_MAX: -33.0,
} as const;
