import {
  EstadoCandidatura,
  EstadoVaga,
  PapelCandidatura,
  AutorAcao,
  CHAVES_CONFIGURACAO,
  JANELA_48H_MS,
} from "@trampo/shared";
import type { Vaga, Candidatura, PerfilFreelancer } from "@trampo/shared";

export type ErroCandidatura =
  | "VAGA_NAO_PUBLICADA"
  | "VAGA_JA_PREENCHIDA"
  | "CANDIDATURA_JA_EXISTE"
  | "SELECAO_REQUER_INTERESSE"
  | "SELECAO_FORA_ESTADO_PERMITIDO"
  | "PAPEL_INVALIDO"
  | "PAPEL_JA_OCUPADO"
  | "FREELANCER_NAO_SELECIONADO"
  | "ESTADO_NAO_PERMITE_CONFIRMACAO"
  | "ESTADO_NAO_PERMITE_RECUSA"
  | "ESTADO_NAO_PERMITE_EXPIRACAO"
  | "ESTADO_NAO_PERMITE_PROMOCAO"
  | "ESTADO_NAO_PERMITE_COMPARECIMENTO"
  | "ESTADO_NAO_PERMITE_CANCELAMENTO"
  | "FREELANCER_COM_RESTRICAO"
  | "LIMITE_CANDIDATURAS_ATINGIDO"
  | "PERFIL_NAO_VERIFICADO";

export interface EfeitoCandidatura {
  candidaturaId?: string;
  atualizar: {
    estado?: EstadoCandidatura;
    papel?: PapelCandidatura;
    janelaExpiraEm?: Date | null;
    convidadoEm?: Date | null;
    interesseEm?: Date | null;
    selecionadoEm?: Date | null;
    confirmadoEm?: Date | null;
    promovidoEm?: Date | null;
    recusadoEm?: Date | null;
    expiradoEm?: Date | null;
    canceladoEm?: Date | null;
    ordemCascata?: number | null;
    ondaCascata?: number;
    pontuacaoSnapshot?: number | null;
    compareceu?: boolean | null;
    comparecimentoEm?: Date | null;
    contestacaoExpiraEm?: Date | null;
  };
}

export interface EfeitoVaga {
  vagaId: string;
  atualizar: {
    estado?: EstadoVaga;
    publicadaEm?: Date | null;
    confirmadaEm?: Date | null;
    concluidaEm?: Date | null;
    canceladaEm?: Date | null;
    canceladaPor?: AutorAcao | null;
    motivoCancelamento?: string | null;
  };
}

export interface TransicaoLog {
  entidade: "vaga" | "candidatura";
  entidadeId: string;
  de: string | null;
  para: string;
  motivo?: string | null;
  ator: AutorAcao;
  atorId?: string | null;
}

export interface NotificacaoCriar {
  usuarioId: string;
  tipo: string;
  titulo: string;
  corpo: string;
  link?: string | null;
  dados?: Record<string, unknown> | null;
}

export interface DecisaoCandidatura<E = never> {
  ok: boolean;
  motivo?: ErroCandidatura | E;
  efeitosCandidatura?: EfeitoCandidatura[];
  efeitosVaga?: EfeitoVaga[];
  transicoes?: TransicaoLog[];
  notificacoes?: NotificacaoCriar[];
  candidatura?: Candidatura;
  vaga?: Vaga;
}

export const TRANSICOES_PERMITIDAS: Record<EstadoCandidatura, EstadoCandidatura[]> = {
  [EstadoCandidatura.CONVIDADO]: [
    EstadoCandidatura.INTERESSE,
    EstadoCandidatura.RECUSADO,
    EstadoCandidatura.CANCELADO,
  ],
  [EstadoCandidatura.INTERESSE]: [
    EstadoCandidatura.SELECIONADO,
    EstadoCandidatura.NAO_SELECIONADO,
    EstadoCandidatura.CANCELADO,
  ],
  [EstadoCandidatura.SELECIONADO]: [
    EstadoCandidatura.CONFIRMADO,
    EstadoCandidatura.RECUSADO,
    EstadoCandidatura.EXPIRADO,
    EstadoCandidatura.CANCELADO,
  ],
  [EstadoCandidatura.CONFIRMADO]: [
    EstadoCandidatura.PROMOCAO_PENDENTE,
    EstadoCandidatura.COMPARECEU,
    EstadoCandidatura.NAO_COMPARECEU,
    EstadoCandidatura.CANCELADO,
  ],
  [EstadoCandidatura.PROMOCAO_PENDENTE]: [
    EstadoCandidatura.CONFIRMADO,
    EstadoCandidatura.RECUSADO,
    EstadoCandidatura.EXPIRADO,
    EstadoCandidatura.CANCELADO,
  ],
  [EstadoCandidatura.COMPARECEU]: [],
  [EstadoCandidatura.NAO_COMPARECEU]: [],
  [EstadoCandidatura.RECUSADO]: [],
  [EstadoCandidatura.EXPIRADO]: [],
  [EstadoCandidatura.NAO_SELECIONADO]: [],
  [EstadoCandidatura.CANCELADO]: [],
};

export function transicaoPermitida(de: EstadoCandidatura, para: EstadoCandidatura): boolean {
  return TRANSICOES_PERMITIDAS[de]?.includes(para) ?? false;
}

export interface CandidatarParams {
  agora: Date;
  vaga: Pick<Vaga, "id" | "estado" | "estabelecimentoId">;
  freelancer: Pick<PerfilFreelancer, "id" | "usuarioId" | "limiteCandidaturas" | "restritoAte" | "totalConfirmacoes">;
  candidaturaExistente?: Pick<Candidatura, "id" | "estado"> | null;
  candidaturasAtivasCount: number;
  perfilVerificado: boolean;
  origem: "INTERESSE_FREELANCER" | "CONVITE_ESTABELECIMENTO";
  convidadoPorId?: string;
}

export function candidatar(params: CandidatarParams): DecisaoCandidatura {
  const {
    agora,
    vaga,
    freelancer,
    candidaturaExistente,
    candidaturasAtivasCount,
    perfilVerificado,
    origem,
  } = params;

  if (vaga.estado !== EstadoVaga.PUBLICADA && vaga.estado !== EstadoVaga.EM_SELECAO) {
    return { ok: false, motivo: "VAGA_NAO_PUBLICADA" };
  }
  if (!perfilVerificado) {
    return { ok: false, motivo: "PERFIL_NAO_VERIFICADO" };
  }
  if (freelancer.restritoAte && freelancer.restritoAte > agora) {
    return { ok: false, motivo: "FREELANCER_COM_RESTRICAO" };
  }
  if (candidaturaExistente) {
    return { ok: false, motivo: "CANDIDATURA_JA_EXISTE" };
  }
  if (candidaturasAtivasCount >= freelancer.limiteCandidaturas) {
    return { ok: false, motivo: "LIMITE_CANDIDATURAS_ATINGIDO" };
  }

  const estadoInicial =
    origem === "CONVITE_ESTABELECIMENTO" ? EstadoCandidatura.CONVIDADO : EstadoCandidatura.INTERESSE;

  const efeito: EfeitoCandidatura = {
    atualizar: {
      estado: estadoInicial,
      papel: PapelCandidatura.NENHUM,
      ondaCascata: 0,
      ...(origem === "CONVITE_ESTABELECIMENTO"
        ? { convidadoEm: agora }
        : { interesseEm: agora }),
    },
  };

  const transicoes: TransicaoLog[] = [
    {
      entidade: "candidatura",
      entidadeId: "NOVA",
      de: null,
      para: estadoInicial,
      ator: origem === "CONVITE_ESTABELECIMENTO" ? AutorAcao.ESTABELECIMENTO : AutorAcao.FREELANCER,
      atorId: origem === "CONVITE_ESTABELECIMENTO" ? params.convidadoPorId : freelancer.usuarioId,
    },
  ];

  const notificacoes: NotificacaoCriar[] =
    origem === "CONVITE_ESTABELECIMENTO"
      ? [
          {
            usuarioId: freelancer.usuarioId,
            tipo: "convite_recebido",
            titulo: "Você recebeu um convite!",
            corpo: `Um estabelecimento convidou você para uma vaga.`,
            link: `/vagas/${vaga.id}`,
            dados: { vagaId: vaga.id },
          },
        ]
      : [];

  return {
    ok: true,
    efeitosCandidatura: [efeito],
    transicoes,
    notificacoes,
  };
}

export interface SelecionarParams {
  agora: Date;
  candidatura: Pick<Candidatura, "id" | "estado" | "freelancerId" | "vagaId">;
  papel: PapelCandidatura;
  ordemCascata?: number | null;
  pontuacaoSnapshot?: number | null;
  janelaSelecaoMinutos: number;
  estabelecimentoUsuarioId: string;
}

export function selecionar(params: SelecionarParams): DecisaoCandidatura {
  const {
    agora,
    candidatura,
    papel,
    ordemCascata,
    pontuacaoSnapshot,
    janelaSelecaoMinutos,
    estabelecimentoUsuarioId,
  } = params;

  if (candidatura.estado !== EstadoCandidatura.INTERESSE) {
    return { ok: false, motivo: "SELECAO_REQUER_INTERESSE" };
  }
  if (papel !== PapelCandidatura.TITULAR && papel !== PapelCandidatura.SUPLENTE) {
    return { ok: false, motivo: "PAPEL_INVALIDO" };
  }

  const janelaExpiraEm = new Date(agora.getTime() + janelaSelecaoMinutos * 60 * 1000);

  const efeito: EfeitoCandidatura = {
    candidaturaId: candidatura.id,
    atualizar: {
      estado: EstadoCandidatura.SELECIONADO,
      papel,
      janelaExpiraEm,
      selecionadoEm: agora,
      ordemCascata: ordemCascata ?? null,
      pontuacaoSnapshot: pontuacaoSnapshot ?? null,
    },
  };

  const transicoes: TransicaoLog[] = [
    {
      entidade: "candidatura",
      entidadeId: candidatura.id,
      de: candidatura.estado,
      para: EstadoCandidatura.SELECIONADO,
      motivo: `Selecionado como ${papel}`,
      ator: AutorAcao.ESTABELECIMENTO,
      atorId: estabelecimentoUsuarioId,
    },
  ];

  return {
    ok: true,
    efeitosCandidatura: [efeito],
    transicoes,
    notificacoes: [
      {
        usuarioId: "",
        tipo: papel === PapelCandidatura.TITULAR ? "selecionado_titular" : "selecionado_suplente",
        titulo: papel === PapelCandidatura.TITULAR ? "Você foi selecionado como titular!" : "Você foi selecionado como suplente!",
        corpo: "Acesse para confirmar os termos da vaga.",
        link: `/vagas/${candidatura.vagaId}`,
        dados: { vagaId: candidatura.vagaId, papel },
      },
    ],
  };
}

export interface ConfirmarParams {
  agora: Date;
  candidatura: Pick<Candidatura, "id" | "estado" | "vagaId" | "freelancerId" | "papel">;
  vaga: Pick<Vaga, "id" | "estado" | "estabelecimentoId">;
  freelancerUsuarioId: string;
  existemOutrosSelecionados: boolean;
}

export function confirmar(params: ConfirmarParams): DecisaoCandidatura {
  const { agora, candidatura, vaga, freelancerUsuarioId } = params;

  if (
    candidatura.estado !== EstadoCandidatura.SELECIONADO &&
    candidatura.estado !== EstadoCandidatura.PROMOCAO_PENDENTE
  ) {
    return { ok: false, motivo: "ESTADO_NAO_PERMITE_CONFIRMACAO" };
  }

  const efeitosCandidatura: EfeitoCandidatura[] = [
    {
      candidaturaId: candidatura.id,
      atualizar: {
        estado: EstadoCandidatura.CONFIRMADO,
        confirmadoEm: agora,
        janelaExpiraEm: null,
        ...(candidatura.estado === EstadoCandidatura.PROMOCAO_PENDENTE
          ? { papel: PapelCandidatura.TITULAR, promovidoEm: agora }
          : {}),
      },
    },
  ];

  const transicoes: TransicaoLog[] = [
    {
      entidade: "candidatura",
      entidadeId: candidatura.id,
      de: candidatura.estado,
      para: EstadoCandidatura.CONFIRMADO,
      motivo: candidatura.estado === EstadoCandidatura.PROMOCAO_PENDENTE ? "Promoção confirmada" : "Termos aceitos",
      ator: AutorAcao.FREELANCER,
      atorId: freelancerUsuarioId,
    },
  ];

  const efeitosVaga: EfeitoVaga[] = [];
  if (candidatura.papel === PapelCandidatura.TITULAR || candidatura.estado === EstadoCandidatura.PROMOCAO_PENDENTE) {
    efeitosVaga.push({
      vagaId: vaga.id,
      atualizar: {
        estado: EstadoVaga.CONFIRMADA,
        confirmadaEm: agora,
      },
    });
    transicoes.push({
      entidade: "vaga",
      entidadeId: vaga.id,
      de: vaga.estado,
      para: EstadoVaga.CONFIRMADA,
      motivo: "Aceite mútuo realizado",
      ator: AutorAcao.SISTEMA,
    });
  }

  return {
    ok: true,
    efeitosCandidatura,
    efeitosVaga,
    transicoes,
  };
}

export interface RecusarParams {
  agora: Date;
  candidatura: Pick<Candidatura, "id" | "estado" | "papel" | "vagaId" | "freelancerId">;
  freelancerUsuarioId: string;
}

export function recusar(params: RecusarParams): DecisaoCandidatura {
  const { agora, candidatura, freelancerUsuarioId } = params;

  if (
    candidatura.estado !== EstadoCandidatura.SELECIONADO &&
    candidatura.estado !== EstadoCandidatura.PROMOCAO_PENDENTE &&
    candidatura.estado !== EstadoCandidatura.CONVIDADO
  ) {
    return { ok: false, motivo: "ESTADO_NAO_PERMITE_RECUSA" };
  }

  return {
    ok: true,
    efeitosCandidatura: [
      {
        candidaturaId: candidatura.id,
        atualizar: {
          estado: EstadoCandidatura.RECUSADO,
          recusadoEm: agora,
          janelaExpiraEm: null,
        },
      },
    ],
    transicoes: [
      {
        entidade: "candidatura",
        entidadeId: candidatura.id,
        de: candidatura.estado,
        para: EstadoCandidatura.RECUSADO,
        motivo: "Recusada pelo freelancer",
        ator: AutorAcao.FREELANCER,
        atorId: freelancerUsuarioId,
      },
    ],
  };
}

export interface ExpirarParams {
  agora: Date;
  candidatura: Pick<Candidatura, "id" | "estado" | "papel" | "vagaId">;
}

export function expirar(params: ExpirarParams): DecisaoCandidatura {
  const { agora, candidatura } = params;

  if (
    candidatura.estado !== EstadoCandidatura.SELECIONADO &&
    candidatura.estado !== EstadoCandidatura.PROMOCAO_PENDENTE
  ) {
    return { ok: false, motivo: "ESTADO_NAO_PERMITE_EXPIRACAO" };
  }

  return {
    ok: true,
    efeitosCandidatura: [
      {
        candidaturaId: candidatura.id,
        atualizar: {
          estado: EstadoCandidatura.EXPIRADO,
          expiradoEm: agora,
          janelaExpiraEm: null,
        },
      },
    ],
    transicoes: [
      {
        entidade: "candidatura",
        entidadeId: candidatura.id,
        de: candidatura.estado,
        para: EstadoCandidatura.EXPIRADO,
        motivo: "Janela de resposta expirada",
        ator: AutorAcao.SISTEMA,
      },
    ],
  };
}

export interface RegistrarComparecimentoParams {
  agora: Date;
  candidatura: Pick<Candidatura, "id" | "estado" | "papel" | "freelancerId">;
  compareceu: boolean;
  contestacaoHoras: number;
  estabelecimentoUsuarioId: string;
}

export function registrarComparecimento(params: RegistrarComparecimentoParams): DecisaoCandidatura {
  const { agora, candidatura, compareceu, contestacaoHoras, estabelecimentoUsuarioId } = params;

  if (candidatura.estado !== EstadoCandidatura.CONFIRMADO) {
    return { ok: false, motivo: "ESTADO_NAO_PERMITE_COMPARECIMENTO" };
  }

  const novoEstado = compareceu ? EstadoCandidatura.COMPARECEU : EstadoCandidatura.NAO_COMPARECEU;
  const contestacaoExpiraEm = compareceu
    ? null
    : new Date(agora.getTime() + contestacaoHoras * 60 * 60 * 1000);

  return {
    ok: true,
    efeitosCandidatura: [
      {
        candidaturaId: candidatura.id,
        atualizar: {
          estado: novoEstado,
          compareceu,
          comparecimentoEm: agora,
          contestacaoExpiraEm,
        },
      },
    ],
    transicoes: [
      {
        entidade: "candidatura",
        entidadeId: candidatura.id,
        de: candidatura.estado,
        para: novoEstado,
        motivo: compareceu ? "Comparecimento registrado" : "Falta registrada",
        ator: AutorAcao.ESTABELECIMENTO,
        atorId: estabelecimentoUsuarioId,
      },
    ],
  };
}

export interface CancelarCandidaturaParams {
  agora: Date;
  candidatura: Pick<Candidatura, "id" | "estado" | "vagaId" | "freelancerId">;
  freelancerUsuarioId: string;
  dataInicioVaga: Date;
}

export function cancelarCandidatura(params: CancelarCandidaturaParams): DecisaoCandidatura {
  const { agora, candidatura, freelancerUsuarioId } = params;

  if (
    candidatura.estado !== EstadoCandidatura.CONFIRMADO &&
    candidatura.estado !== EstadoCandidatura.INTERESSE &&
    candidatura.estado !== EstadoCandidatura.CONVIDADO
  ) {
    return { ok: false, motivo: "ESTADO_NAO_PERMITE_CANCELAMENTO" };
  }

  return {
    ok: true,
    efeitosCandidatura: [
      {
        candidaturaId: candidatura.id,
        atualizar: {
          estado: EstadoCandidatura.CANCELADO,
          canceladoEm: agora,
          janelaExpiraEm: null,
        },
      },
    ],
    transicoes: [
      {
        entidade: "candidatura",
        entidadeId: candidatura.id,
        de: candidatura.estado,
        para: EstadoCandidatura.CANCELADO,
        motivo: "Cancelada pelo freelancer",
        ator: AutorAcao.FREELANCER,
        atorId: freelancerUsuarioId,
      },
    ],
  };
}

export function calcularPenalidadeCancelamento(agora: Date, dataInicioVaga: Date): "SEM_PENALIDADE" | "LEVE" | "GRAVE" {
  const diffMs = dataInicioVaga.getTime() - agora.getTime();
  const diffHoras = diffMs / (1000 * 60 * 60);
  if (diffHoras > 24) return "SEM_PENALIDADE";
  if (diffHoras >= 4) return "LEVE";
  return "GRAVE";
}
