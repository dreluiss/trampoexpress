import {
  EstadoCandidatura,
  PapelCandidatura,
  AutorAcao,
  CHAVES_CONFIGURACAO,
} from "@trampo/shared";
import type { Candidatura, Vaga } from "@trampo/shared";
import type { DecisaoCandidatura, EfeitoCandidatura, EfeitoVaga, TransicaoLog, NotificacaoCriar } from "./candidatura";

export type ErroCascata =
  | "CANDIDATO_NAO_ESTA_CONFIRMADO"
  | "NAO_EXISTE_SUPLENTE"
  | "NAO_EXISTE_PROXIMO"
  | "CASCATA_MAX_ONDAS_ATINGIDO"
  | "PROMOCAO_EM_ANDAMENTO";

export interface DecisaoCascata<E = never> {
  ok: boolean;
  motivo?: ErroCascata | E;
  efeitosCandidatura?: EfeitoCandidatura[];
  efeitosVaga?: EfeitoVaga[];
  transicoes?: TransicaoLog[];
  notificacoes?: NotificacaoCriar[];
}

export interface PromoverSuplenteParams {
  agora: Date;
  titular: Pick<Candidatura, "id" | "estado" | "papel" | "vagaId" | "freelancerId">;
  suplente?: Pick<Candidatura, "id" | "estado" | "papel" | "vagaId" | "freelancerId">;
  janelaPromocaoMinutos: number;
  cascataMaxOndas: number;
}

export function promoverSuplente(params: PromoverSuplenteParams): DecisaoCascata {
  const { agora, titular, suplente, janelaPromocaoMinutos } = params;

  if (titular.papel !== PapelCandidatura.TITULAR || titular.estado !== EstadoCandidatura.CONFIRMADO) {
    return { ok: false, motivo: "CANDIDATO_NAO_ESTA_CONFIRMADO" };
  }
  if (!suplente || suplente.papel !== PapelCandidatura.SUPLENTE || suplente.estado !== EstadoCandidatura.CONFIRMADO) {
    return { ok: false, motivo: "NAO_EXISTE_SUPLENTE" };
  }

  const titularAnteriorFinalizado: EfeitoCandidatura = {
    candidaturaId: titular.id,
    atualizar: { estado: EstadoCandidatura.CANCELADO, canceladoEm: agora },
  };

  const suplentePromovido: EfeitoCandidatura = {
    candidaturaId: suplente.id,
    atualizar: {
      estado: EstadoCandidatura.PROMOCAO_PENDENTE,
      papel: PapelCandidatura.SUPLENTE,
      janelaExpiraEm: new Date(agora.getTime() + janelaPromocaoMinutos * 60 * 1000),
      promovidoEm: agora,
      ondaCascata: (suplente as any).ondaCascata ?? 0,
    },
  };

  return {
    ok: true,
    efeitosCandidatura: [titularAnteriorFinalizado, suplentePromovido],
    transicoes: [
      {
        entidade: "candidatura",
        entidadeId: titular.id,
        de: titular.estado,
        para: EstadoCandidatura.CANCELADO,
        motivo: "Titular saiu / faltou — acionando suplente",
        ator: AutorAcao.SISTEMA,
      },
      {
        entidade: "candidatura",
        entidadeId: suplente.id,
        de: suplente.estado,
        para: EstadoCandidatura.PROMOCAO_PENDENTE,
        motivo: "Promovido de suplente para titularidade",
        ator: AutorAcao.SISTEMA,
      },
    ],
    notificacoes: [
      {
        usuarioId: "",
        tipo: "promocao_suplente",
        titulo: "Você foi promovido para titular!",
        corpo: "O titular não poderá comparecer. Confirme se pode assumir a vaga.",
        link: `/vagas/${titular.vagaId}`,
        dados: { vagaId: titular.vagaId, critico: true },
      },
    ],
  };
}

export interface ProximaOndaParams {
  agora: Date;
  vaga: Pick<Vaga, "id" | "estado">;
  expirado: Pick<Candidatura, "id" | "estado" | "vagaId" | "ordemCascata" | "ondaCascata">;
  listaCandidatosOrdenada: { freelancerId: string; candidaturaId?: string; estado?: EstadoCandidatura; ordemCascata?: number | null }[];
  janelaPromocaoMinutos: number;
  cascataMaxOndas: number;
  estabelecimentoUsuarioId: string;
}

export function proximaOnda(params: ProximaOndaParams): DecisaoCascata {
  const {
    agora,
    vaga,
    expirado,
    listaCandidatosOrdenada,
    janelaPromocaoMinutos,
    cascataMaxOndas,
    estabelecimentoUsuarioId,
  } = params;

  const ondaAtual = expirado.ondaCascata + 1;
  if (ondaAtual > cascataMaxOndas) {
    return {
      ok: true,
      efeitosVaga: [
        {
          vagaId: vaga.id,
          atualizar: {},
        },
      ],
      transicoes: [],
      notificacoes: [
        {
          usuarioId: estabelecimentoUsuarioId,
          tipo: "cascata_esgotada",
          titulo: "Cascata de suplentes esgotada",
          corpo: "Nenhum dos candidatos respondeu à promoção. Retorne à vaga para decidir.",
          link: `/estabelecimento/vagas/${vaga.id}`,
          dados: { vagaId: vaga.id },
        },
      ],
    };
  }

  const ordemAtual = expirado.ordemCascata ?? -1;
  const proximo = listaCandidatosOrdenada.find(
    (c) =>
      (c.estado === EstadoCandidatura.INTERESSE ||
        c.estado === EstadoCandidatura.NAO_SELECIONADO ||
        !c.estado) &&
      (c.ordemCascata === null || c.ordemCascata === undefined || c.ordemCascata > ordemAtual)
  );

  if (!proximo) {
    return {
      ok: false,
      motivo: "NAO_EXISTE_PROXIMO",
      notificacoes: [
        {
          usuarioId: estabelecimentoUsuarioId,
          tipo: "cascata_esgotada",
          titulo: "Sem mais candidatos para cascata",
          corpo: "Não há mais candidatos ranqueados para a cascata automática.",
          link: `/estabelecimento/vagas/${vaga.id}`,
          dados: { vagaId: vaga.id },
        },
      ],
    };
  }

  const efeitos: EfeitoCandidatura[] = [];
  const transicoes: TransicaoLog[] = [];

  if (expirado.estado === EstadoCandidatura.PROMOCAO_PENDENTE || expirado.estado === EstadoCandidatura.SELECIONADO) {
    efeitos.push({
      candidaturaId: expirado.id,
      atualizar: { estado: EstadoCandidatura.EXPIRADO, expiradoEm: agora, janelaExpiraEm: null, papel: PapelCandidatura.NENHUM },
    });
    transicoes.push({
      entidade: "candidatura",
      entidadeId: expirado.id,
      de: expirado.estado,
      para: EstadoCandidatura.EXPIRADO,
      motivo: `Onda ${expirado.ondaCascata} da cascata expirou`,
      ator: AutorAcao.SISTEMA,
    });
  }

  efeitos.push({
    candidaturaId: proximo.candidaturaId,
    atualizar: {
      estado: EstadoCandidatura.SELECIONADO,
      papel: PapelCandidatura.SUPLENTE,
      janelaExpiraEm: new Date(agora.getTime() + janelaPromocaoMinutos * 60 * 1000),
      selecionadoEm: agora,
      ordemCascata: (proximo.ordemCascata ?? ordemAtual + 1),
      ondaCascata: ondaAtual,
    },
  });
  transicoes.push({
    entidade: "candidatura",
    entidadeId: proximo.candidaturaId ?? "NOVA",
    de: proximo.estado ?? null,
    para: EstadoCandidatura.SELECIONADO,
    motivo: `Onda ${ondaAtual} da cascata — próximo candidato`,
    ator: AutorAcao.SISTEMA,
  });

  return {
    ok: true,
    efeitosCandidatura: efeitos,
    transicoes,
    notificacoes: [
      {
        usuarioId: "",
        tipo: "cascata_onda",
        titulo: "Você foi chamado para a vaga!",
        corpo: `Onda ${ondaAtual} de cascata. Confirme os termos para ser suplente.`,
        link: `/vagas/${vaga.id}`,
        dados: { vagaId: vaga.id, onda: ondaAtual },
      },
    ],
  };
}
