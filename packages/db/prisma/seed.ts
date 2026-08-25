import { PrismaClient, GrupoCategoria, TipoPerfil, CicloCobranca } from "@prisma/client";
import { CHAVES_CONFIGURACAO } from "@trampo/shared";

const prisma = new PrismaClient();

interface CategoriaSeed {
  slug: string;
  nome: string;
  grupo: GrupoCategoria;
  ordem: number;
}

interface MunicipioSeed {
  id: number;
  nome: string;
  uf: string;
  bairros: { nome: string; lat: number; lng: number }[];
}

const CATEGORIAS: CategoriaSeed[] = [
  { slug: "garcom", nome: "Garçom / Garçonete", grupo: GrupoCategoria.ALIMENTACAO, ordem: 1 },
  { slug: "auxiliar-cozinha", nome: "Auxiliar de cozinha", grupo: GrupoCategoria.ALIMENTACAO, ordem: 2 },
  { slug: "chapeiro", nome: "Chapeiro", grupo: GrupoCategoria.ALIMENTACAO, ordem: 3 },
  { slug: "barman", nome: "Barman / Barista", grupo: GrupoCategoria.ALIMENTACAO, ordem: 4 },
  { slug: "cozinheiro", nome: "Cozinheiro", grupo: GrupoCategoria.ALIMENTACAO, ordem: 5 },
  { slug: "auxiliar-copa", nome: "Auxiliar de copa", grupo: GrupoCategoria.ALIMENTACAO, ordem: 6 },

  { slug: "atendente-balcao", nome: "Atendente de balcão", grupo: GrupoCategoria.COMERCIO, ordem: 1 },
  { slug: "operador-caixa", nome: "Operador de caixa", grupo: GrupoCategoria.COMERCIO, ordem: 2 },
  { slug: "repositor-mercadorias", nome: "Repositor de mercadorias", grupo: GrupoCategoria.COMERCIO, ordem: 3 },
  { slug: "estoquista", nome: "Estoquista", grupo: GrupoCategoria.COMERCIO, ordem: 4 },
  { slug: "promotor-vendas", nome: "Promotor de vendas", grupo: GrupoCategoria.COMERCIO, ordem: 5 },
  { slug: "empacotador", nome: "Empacotador", grupo: GrupoCategoria.COMERCIO, ordem: 6 },

  { slug: "auxiliar-limpeza", nome: "Auxiliar de limpeza", grupo: GrupoCategoria.SERVICOS_EVENTOS, ordem: 1 },
  { slug: "portaria-controle", nome: "Portaria e controle de acesso", grupo: GrupoCategoria.SERVICOS_EVENTOS, ordem: 2 },
  { slug: "montagem-desmontagem-eventos", nome: "Montagem e desmontagem de eventos", grupo: GrupoCategoria.SERVICOS_EVENTOS, ordem: 3 },
  { slug: "recepcionista", nome: "Recepcionista", grupo: GrupoCategoria.SERVICOS_EVENTOS, ordem: 4 },
  { slug: "entregador", nome: "Entregador", grupo: GrupoCategoria.SERVICOS_EVENTOS, ordem: 5 },
  { slug: "auxiliar-geral", nome: "Auxiliar geral", grupo: GrupoCategoria.SERVICOS_EVENTOS, ordem: 6 },
];

const MUNICIPIOS_PILOTO: MunicipioSeed[] = [
  {
    id: 4201608,
    nome: "Araranguá",
    uf: "SC",
    bairros: [
      { nome: "Centro", lat: -28.9379, lng: -49.4136 },
      { nome: "Bairro Universitário", lat: -28.9245, lng: -49.4110 },
      { nome: "Jardim Atlântico", lat: -28.9172, lng: -49.4047 },
      { nome: "Santa Rita", lat: -28.9482, lng: -49.4215 },
      { nome: "São Cristóvão", lat: -28.9326, lng: -49.4289 },
      { nome: "Vila Nova", lat: -28.9453, lng: -49.4067 },
      { nome: "São Vicente", lat: -28.9211, lng: -49.4201 },
      { nome: "Mato Alto", lat: -28.9534, lng: -49.4178 },
    ],
  },
  {
    id: 4207304,
    nome: "Içara",
    uf: "SC",
    bairros: [
      { nome: "Centro", lat: -28.7173, lng: -49.3074 },
      { nome: "Nossa Senhora da Salete", lat: -28.7204, lng: -49.3011 },
      { nome: "São Sebastião", lat: -28.7125, lng: -49.3132 },
      { nome: "Nossa Senhora de Fátima", lat: -28.7251, lng: -49.3105 },
    ],
  },
  {
    id: 4204608,
    nome: "Criciúma",
    uf: "SC",
    bairros: [
      { nome: "Centro", lat: -28.6775, lng: -49.3696 },
      { nome: "Santa Bárbara", lat: -28.6701, lng: -49.3610 },
      { nome: "São Clemente", lat: -28.6850, lng: -49.3782 },
      { nome: "Próspera", lat: -28.6812, lng: -49.3603 },
      { nome: "Zona C", lat: -28.6727, lng: -49.3758 },
    ],
  },
  {
    id: 4217802,
    nome: "Sombrio",
    uf: "SC",
    bairros: [
      { nome: "Centro", lat: -29.0997, lng: -49.5995 },
      { nome: "São Sebastião", lat: -29.0952, lng: -49.5941 },
      { nome: "Santa Isabel", lat: -29.1043, lng: -49.6051 },
    ],
  },
  {
    id: 4219408,
    nome: "Turvo",
    uf: "SC",
    bairros: [
      { nome: "Centro", lat: -28.8871, lng: -49.3884 },
      { nome: "São Vicente", lat: -28.8915, lng: -49.3831 },
    ],
  },
];

const CONFIGURACAO_PADRAO: { chave: string; valor: string; descricao: string }[] = [
  { chave: CHAVES_CONFIGURACAO.COBRANCA_ATIVA, valor: "false", descricao: "Piloto gratuito para os dois lados" },
  { chave: CHAVES_CONFIGURACAO.JANELA_SELECAO_MINUTOS, valor: "120", descricao: "Prazo para o selecionado aceitar os termos (min)" },
  { chave: CHAVES_CONFIGURACAO.JANELA_PROMOCAO_MINUTOS, valor: "45", descricao: "Prazo para suplente confirmar promoção (min). 45 por falta de push nativo" },
  { chave: CHAVES_CONFIGURACAO.CASCATA_MAX_ONDAS, valor: "3", descricao: "Máximo de ondas de cascata automática" },
  { chave: CHAVES_CONFIGURACAO.CONTESTACAO_HORAS, valor: "48", descricao: "Prazo para o freelancer contestar uma falta (h)" },
  { chave: CHAVES_CONFIGURACAO.PRAZO_AVALIACAO_DIAS, valor: "7", descricao: "Prazo para avaliação bilateral após conclusão (dias)" },
  { chave: CHAVES_CONFIGURACAO.RANKING_PESO_PARCERIA, valor: "30", descricao: "Peso de parceria prévia no ranking" },
  { chave: CHAVES_CONFIGURACAO.RANKING_PESO_COMPARECIMENTO, valor: "25", descricao: "Peso da taxa de comparecimento no ranking" },
  { chave: CHAVES_CONFIGURACAO.RANKING_PESO_REPUTACAO, valor: "20", descricao: "Peso da reputação média no ranking" },
  { chave: CHAVES_CONFIGURACAO.RANKING_PESO_CATEGORIA, valor: "15", descricao: "Peso da compatibilidade de categoria no ranking" },
  { chave: CHAVES_CONFIGURACAO.RANKING_PESO_PROXIMIDADE, valor: "10", descricao: "Peso da proximidade geográfica no ranking" },
  { chave: CHAVES_CONFIGURACAO.COLD_START_NOTA_NEUTRA, valor: "4.0", descricao: "Nota padrão para freelancer com menos de 3 avaliações" },
  { chave: CHAVES_CONFIGURACAO.COLD_START_CANDIDATURAS_BONUS, valor: "5", descricao: "Quantidade de candidaturas com bônus de visibilidade para novo usuário" },
];

const PLANOS_PADRAO = [
  {
    slug: "estabelecimento-gratuito",
    nome: "Gratuito (Piloto)",
    precoCentavos: 0,
    ciclo: CicloCobranca.MENSAL,
    limiteVagasSimultaneas: null,
    limiteCandidaturasSimultaneas: null,
    destinadoA: TipoPerfil.ESTABELECIMENTO,
    ativo: true,
  },
  {
    slug: "estabelecimento-basico",
    nome: "Básico (5 vagas)",
    precoCentavos: 0,
    ciclo: CicloCobranca.MENSAL,
    limiteVagasSimultaneas: 5,
    limiteCandidaturasSimultaneas: null,
    destinadoA: TipoPerfil.ESTABELECIMENTO,
    ativo: false,
  },
  {
    slug: "estabelecimento-pro",
    nome: "Pro (20 vagas)",
    precoCentavos: 0,
    ciclo: CicloCobranca.MENSAL,
    limiteVagasSimultaneas: 20,
    limiteCandidaturasSimultaneas: null,
    destinadoA: TipoPerfil.ESTABELECIMENTO,
    ativo: false,
  },
  {
    slug: "freelancer-gratuito",
    nome: "Gratuito (Freelancer)",
    precoCentavos: 0,
    ciclo: CicloCobranca.MENSAL,
    limiteVagasSimultaneas: null,
    limiteCandidaturasSimultaneas: null,
    destinadoA: TipoPerfil.FREELANCER,
    ativo: true,
  },
];

async function seed() {
  console.log("🌱 Iniciando seed...");

  console.log("📚 Criando categorias...");
  for (const cat of CATEGORIAS) {
    await prisma.categoria.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
  }
  console.log(`✅ ${CATEGORIAS.length} categorias criadas`);

  console.log("📍 Criando municípios e bairros da praça piloto...");
  let totalBairros = 0;
  for (const mun of MUNICIPIOS_PILOTO) {
    await prisma.municipio.upsert({
      where: { id: mun.id },
      update: { nome: mun.nome, uf: mun.uf },
      create: { id: mun.id, nome: mun.nome, uf: mun.uf },
    });
    for (const b of mun.bairros) {
      await prisma.bairro.upsert({
        where: {
          municipioId_nome: { municipioId: mun.id, nome: b.nome },
        },
        update: { latitude: b.lat, longitude: b.lng },
        create: {
          municipioId: mun.id,
          nome: b.nome,
          latitude: b.lat,
          longitude: b.lng,
        },
      });
      totalBairros++;
    }
  }
  console.log(`✅ ${MUNICIPIOS_PILOTO.length} municípios e ${totalBairros} bairros criados`);

  console.log("⚙️ Criando chaves de Configuracao...");
  for (const cfg of CONFIGURACAO_PADRAO) {
    await prisma.configuracao.upsert({
      where: { chave: cfg.chave },
      update: { valor: cfg.valor, descricao: cfg.descricao },
      create: cfg,
    });
  }
  console.log(`✅ ${CONFIGURACAO_PADRAO.length} chaves de configuração criadas`);

  console.log("💳 Criando Planos (modelados, desligados no piloto)...");
  for (const plano of PLANOS_PADRAO) {
    await prisma.plano.upsert({
      where: { slug: plano.slug },
      update: plano,
      create: plano,
    });
  }
  console.log(`✅ ${PLANOS_PADRAO.length} planos criados`);

  console.log("🎉 Seed concluído com sucesso!");
}

seed()
  .catch((e) => {
    console.error("❌ Erro no seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
