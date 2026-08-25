import type {
  TipoPerfil,
  EstadoVaga,
  PapelCandidatura,
  EstadoCandidatura,
  OrigemCandidatura,
  Turno,
  GrupoCategoria,
  NivelExperiencia,
  AutorAcao,
  StatusContestacao,
  TipoTermo,
  CicloCobranca,
  StatusAssinatura,
  SituacaoCadastralCnpj,
} from "./enums";

export type Id = string;

export interface Categoria {
  id: number;
  slug: string;
  nome: string;
  grupo: GrupoCategoria;
  ordem: number;
  ativa: boolean;
}

export interface Municipio {
  id: number;
  nome: string;
  uf: string;
}

export interface Bairro {
  id: number;
  municipioId: number;
  nome: string;
  latitude: number;
  longitude: number;
}

export interface Usuario {
  id: Id;
  authProviderId: string;
  email: string;
  emailVerificadoEm: Date | null;
  telefone: string | null;
  telefoneVerificadoEm: Date | null;
  tipoAtivo: TipoPerfil;
  ativo: boolean;
  anonimizadoEm: Date | null;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface PerfilFreelancer {
  id: Id;
  usuarioId: Id;
  nomeCompleto: string;
  nomeExibicao: string;
  fotoUrl: string | null;
  bio: string | null;
  municipioId: number;
  bairroId: number;
  raioKm: number;
  limiteCandidaturas: number;
  restritoAte: Date | null;
  notaMedia: number | null;
  totalAvaliacoes: number;
  tramposConcluidos: number;
  totalConfirmacoes: number;
  totalFaltas: number;
  taxaComparecimento: number | null;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface PerfilEstabelecimento {
  id: Id;
  usuarioId: Id;
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string;
  situacaoCadastral: SituacaoCadastralCnpj;
  consultaCnpjEm: Date;
  ramo: string | null;
  municipioId: number;
  bairroId: number;
  logradouro: string;
  numero: string;
  complemento: string | null;
  cep: string;
  notaMedia: number | null;
  totalAvaliacoes: number;
  vagasPublicadas: number;
  totalContratacoes: number;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface Vaga {
  id: Id;
  estabelecimentoId: Id;
  titulo: string;
  descricao: string;
  categoriaId: number;
  valorCentavos: number;
  turno: Turno;
  dataInicio: Date;
  dataFim: Date;
  cargaHorariaHoras: number | null;
  municipioId: number;
  bairroId: number;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  estado: EstadoVaga;
  publicadaEm: Date | null;
  confirmadaEm: Date | null;
  concluidaEm: Date | null;
  canceladaEm: Date | null;
  canceladaPor: AutorAcao | null;
  motivoCancelamento: string | null;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface Candidatura {
  id: Id;
  vagaId: Id;
  freelancerId: Id;
  origem: OrigemCandidatura;
  papel: PapelCandidatura;
  estado: EstadoCandidatura;
  ordemCascata: number | null;
  ondaCascata: number;
  pontuacaoSnapshot: number | null;
  janelaExpiraEm: Date | null;
  convidadoEm: Date | null;
  interesseEm: Date | null;
  selecionadoEm: Date | null;
  confirmadoEm: Date | null;
  promovidoEm: Date | null;
  recusadoEm: Date | null;
  expiradoEm: Date | null;
  canceladoEm: Date | null;
  compareceu: boolean | null;
  comparecimentoEm: Date | null;
  contestacaoExpiraEm: Date | null;
  reputacaoAplicadaEm: Date | null;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface Avaliacao {
  id: Id;
  vagaId: Id;
  avaliadorId: Id;
  avaliadoId: Id;
  estrelas: number;
  comentario: string | null;
  criadaEm: Date;
  liberadaEm: Date | null;
}

export interface Parceria {
  id: Id;
  estabelecimentoId: Id;
  freelancerId: Id;
  tramposConcluidos: number;
  primeiroTrampoEm: Date;
  ultimoTrampoEm: Date;
}

export interface Configuracao {
  chave: string;
  valor: string;
  descricao: string | null;
  atualizadoEm: Date;
}

export interface LogTransicao {
  id: Id;
  entidade: string;
  entidadeId: Id;
  de: string | null;
  para: string;
  motivo: string | null;
  ator: AutorAcao;
  atorId: Id | null;
  criadoEm: Date;
}

export interface EventoMetrica {
  id: Id;
  tipo: string;
  usuarioId: Id | null;
  vagaId: Id | null;
  candidaturaId: Id | null;
  dados: Record<string, unknown> | null;
  criadoEm: Date;
}
