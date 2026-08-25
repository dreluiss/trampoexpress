# ARQUITETURA.md — TrampoExpress

> **O que é este arquivo.** A forma técnica do sistema. Responde *como isto é
> montado*. Para o contexto de produto leia `PROJETO.md`; para as invariantes e
> proibições leia `RULES.md`, que é normativo e vence este documento em caso de
> conflito.

---

## 1. Visão em uma página

```
┌──────────────────────────────────────┐   ┌─────────────────────────────┐
│  APLICAÇÃO WEB RESPONSIVA            │   │  WORKER (processo separado) │
│  Next.js · App Router                │   │  cron de 1 minuto           │
│  painel do estabelecimento           │   │  sem usuário, sem sessão    │
│  painel do freelancer                │   └──────────────┬──────────────┘
└──────────────────┬───────────────────┘                  │
                   │ tipos compartilhados                 │ varre janelas
                   ▼                                      │ vencidas
┌──────────────────────────────────────┐                  │
│  API tRPC                            │                  │
│  auth · autorização · Zod na borda   │                  │
└──────────────────┬───────────────────┘                  │
                   ▼                                      ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  packages/core — FUNÇÕES PURAS                                           │
│  pontuação do ranking · máquina de estados · cascata · cancelamento       │
└────────────────────────────────┬─────────────────────────────────────────┘
                                 ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  packages/db — Prisma · única definição do schema e das migrações         │
└────────────────────────────────┬─────────────────────────────────────────┘
                                 ▼
                    ┌────────────────────────────┐
                    │  PostgreSQL                │
                    │  invariantes por índice    │
                    └────────────────────────────┘
```

**Duas entradas, um domínio.** A aplicação e o worker são portas diferentes para
as mesmas regras. O worker **não passa pela API** porque não tem usuário nem
sessão — ele chama o domínio direto. Manter as regras em `core` é o que permite
essa segunda entrada sem duplicar a lógica de promoção do suplente.

---

## 2. Stack

| Camada | Escolha | Motivo |
|---|---|---|
| Linguagem | **TypeScript** `strict` | Tipagem é o corretor automático do agente |
| Web | **Next.js** (App Router) | Dois painéis, landing e API no mesmo projeto |
| API | **tRPC** | Tipos atravessam a rede sozinhos; já pronta para um app futuro |
| Banco | **PostgreSQL** | Domínio relacional e movido a estado |
| ORM | **Prisma** | `schema.prisma` é a fonte da verdade que o agente lê |
| Estilo | **Tailwind + shadcn/ui** | Componentes entram como código-fonte, legíveis pelo agente |
| Auth | **Clerk** ou **Auth.js** | Google e e-mail/senha; ver § 7 |
| Validação | **Zod** | Um schema valida formulário, API e borda do banco |
| E-mail | **Resend** | API simples, bom volume gratuito |
| SMS | **Zenvia** ou **Comtele** | Bem mais barato que Twilio em número nacional |
| Arquivos | **Cloudflare R2** | S3-compatível, egress barato |
| Hospedagem | **Railway** | Processo longo, Postgres no mesmo projeto, cron sem ginástica |
| Testes | **Vitest + Playwright** | Ver § 11 |
| Monorepo | **pnpm workspaces** | Simples; Turborepo só se o build ficar lento |

### Por que esta lista e não outra

O código será escrito por agente de IA. Agente não é desenvolvedor júnior
genérico: é excelente em terreno muito pisado e péssimo em arranjo criativo, e
isso inverte alguns instintos de arquitetura.

- **Convencional vence elegante.** Cada escolha fora do caminho comum é
  território onde o agente inventa API que não existe. Este conjunto tem exemplo
  aos milhões; uma arquitetura autoral tem zero.
- **Um repositório, não serviços.** Microserviços quebram agente de IA: ele
  perde o fio entre repositórios e inventa contratos. Nada aqui tem escala que
  justifique separar.
- **Contrato tipado, não documentado.** Mudar o formato de uma vaga quebra na
  compilação, não em produção.
- **Domínio isolado do framework.** Ranking e máquina de estados viram funções
  puras, testáveis sem banco e sem HTTP.

---

## 3. Monorepo e fronteiras de camada

```
trampoexpress/
├── apps/
│   ├── web/                     Next.js — UI dos dois perfis + API tRPC
│   │   ├── src/app/             rotas (App Router)
│   │   ├── src/server/api/      routers tRPC
│   │   ├── src/components/      UI, shadcn incluído
│   │   └── src/lib/             adaptadores: e-mail, sms, storage, brasilapi
│   └── worker/                  processo cron
│       └── src/tarefas/         uma tarefa por vencimento (ver § 6)
├── packages/
│   ├── core/                    regras puras — sem I/O, sem framework
│   │   ├── ranking.ts
│   │   ├── candidatura.ts       máquina de estados
│   │   ├── cascata.ts
│   │   ├── cancelamento.ts
│   │   ├── reputacao.ts
│   │   └── distancia.ts         Haversine
│   ├── db/
│   │   ├── prisma/schema.prisma
│   │   ├── prisma/migrations/
│   │   ├── prisma/seed.ts
│   │   └── src/repositorios/    único ponto de acesso ao Prisma
│   └── shared/                  schemas Zod, tipos, constantes
├── PROJETO.md
├── ARQUITETURA.md
└── RULES.md
```

### Regras de fronteira — sem exceção

| Regra | Por quê |
|---|---|
| Nada em `core` importa Prisma, Next ou React | Se precisa do banco para ser testada, a função está na camada errada |
| Nada fora de `packages/db` importa `@prisma/client` | Um só lugar sabe falar com o banco |
| Nenhuma regra de negócio em componente ou route handler | O handler valida, chama `core`, persiste, devolve |
| `shared` não importa nada dos outros pacotes | É a base da pirâmide |

Antes de criar arquivo novo, procure onde a responsabilidade já mora. **Função
duplicada em dois pacotes é o erro mais caro deste projeto.**

Sugestão de trava automática: `eslint-plugin-boundaries` ou
`import/no-restricted-paths` para transformar essas quatro regras em erro de
lint, em vez de acordo de cavalheiros.

---

## 4. Fluxo de uma requisição

Exemplo real e completo: **o freelancer confirma os termos da vaga**. Use este
formato como molde para toda mutação de estado.

```ts
// apps/web/src/server/api/routers/candidatura.ts

confirmarTermos: procedimentoAutenticado
  .input(confirmarTermosSchema)              // 1. Zod de packages/shared
  .mutation(async ({ ctx, input }) => {

    return await ctx.db.$transaction(async (tx) => {

      // 2. bloqueia a vaga — sem isso duas confirmações simultâneas
      //    passam pela checagem e o índice único rejeita depois
      const vaga = await repositorios.vaga.buscarParaAtualizar(tx, input.vagaId)

      const candidatura = await repositorios.candidatura.buscar(
        tx, input.vagaId, ctx.freelancerId
      )

      // 3. autorização: é dele mesmo?
      if (candidatura.freelancerId !== ctx.freelancerId) throw semPermissao()

      // 4. DECISÃO fica em core — função pura, recebe `agora`
      const decisao = core.candidatura.confirmar({ candidatura, vaga, agora: ctx.agora })
      if (!decisao.ok) throw erroDeDominio(decisao.motivo)

      // 5. aplica o efeito descrito pela decisão
      await repositorios.candidatura.aplicar(tx, decisao.efeitos)
      await repositorios.log.registrar(tx, decisao.transicoes)   // LogTransicao
      await repositorios.metrica.registrar(tx, 'aceite_mutuo', { vagaId: vaga.id })

      // 6. notificação é gravada, não enviada aqui
      await repositorios.notificacao.criar(tx, decisao.notificacoes)

      // 7. retorno com select EXPLÍCITO — privacidade, RULES.md § 8
      return montarDtoCandidatura(decisao.candidatura, { contatoLiberado: true })
    })
  })
```

Sete pontos que fazem esse molde valer:

1. **Zod na borda**, com o schema vindo de `shared` — o mesmo do formulário.
2. **`FOR UPDATE` na vaga** antes de qualquer leitura de candidatura da vaga.
3. **Autorização explícita**, nunca implícita pela rota.
4. **A decisão mora em `core`**, recebe `agora` por parâmetro e devolve um
   resultado descrevendo efeitos — não executa nada.
5. **Persistência e `LogTransicao` na mesma transação.** Transição sem log é
   proibida.
6. **Notificação é gravada, não enviada.** O envio é responsabilidade do worker,
   o que torna o commit rápido e o disparo reexecutável.
7. **`select` explícito no retorno.** Nunca devolver objeto inteiro do banco.

---

## 5. Modelo de dados

A fonte da verdade é `packages/db/prisma/schema.prisma` — 24 modelos, 14 enums.
Não crie campo em código antes de ele existir lá.

**Blocos:**

| Bloco | Modelos |
|---|---|
| Identidade | `Usuario`, `PerfilFreelancer`, `PerfilEstabelecimento` |
| Taxonomia | `Categoria`, `SugestaoCategoria`, `FreelancerCategoria`, `Disponibilidade` |
| Geografia | `Municipio`, `Bairro`, `FreelancerMunicipio` |
| Núcleo | `Vaga`, `Candidatura`, `Contestacao` |
| Reputação | `Avaliacao`, `Parceria` |
| Comunicação | `PerguntaVaga`, `Mensagem`, `Notificacao` |
| Conformidade | `TermoAceite` |
| Monetização | `Plano`, `Assinatura` (desligados no piloto) |
| Operação | `Configuracao`, `LogTransicao`, `EventoMetrica` |

### Invariantes no banco

Regra que vive só no código é regra que alguém eventualmente contorna sem
perceber — inclusive um agente gerando um caminho novo. O arquivo
`invariantes.sql` entra como migração e traz, entre outras:

- **Índice único parcial: um titular ativo por vaga.** A mais importante do
  sistema. Sem ela, o titular aceitando ao mesmo tempo que o worker promove o
  suplente produz duas pessoas para um turno.
- Índice único parcial equivalente para o suplente.
- `UNIQUE (vaga_id, freelancer_id)` e `UNIQUE (vaga_id, avaliador_id)`.
- `CHECK` de valor positivo com teto, período coerente, estrelas de 1 a 5,
  ninguém avaliando a si mesmo, CNPJ e telefone só dígitos, coordenada dentro do
  território brasileiro, no máximo 3 ondas de cascata.
- `CHECK` garantindo que estado que espera resposta tenha `janela_expira_em`
  preenchido — sem isso o worker nunca encontra a candidatura e ela fica presa.
- Índices parciais para a varredura do worker e trigram para busca por título.

**Ordem de operações que importa:** ao promover o suplente, o registro do titular
anterior precisa ir para estado terminal **antes** de o suplente virar TITULAR.
Invertido, o índice único rejeita a atualização.

### Agregados denormalizados

`PerfilFreelancer` e `PerfilEstabelecimento` guardam `notaMedia`,
`taxaComparecimento`, `tramposConcluidos` e afins. Existem para o ranking não
varrer tabela a cada consulta. **Nunca escreva neles direto** — use as funções de
`core` chamadas pelo worker. Há `CHECK` impedindo valor negativo, porque
decremento errado num caminho novo distorceria o ranking sem erro visível.

---

## 6. O worker

`apps/worker` roda a cada minuto e é **o único lugar onde o tempo dispara
mudança de estado**.

> **Proibido `setTimeout`, `setInterval` ou fila em memória para agendar regra de
> negócio.** Funciona em desenvolvimento e perde tudo no primeiro deploy — o
> suplente simplesmente nunca é promovido, e ninguém percebe até faltar gente no
> turno. O padrão é: gravar o vencimento numa coluna, varrer o que venceu.

Tarefas de cada passagem:

| # | Tarefa | Ação |
|---|---|---|
| 1 | Janelas vencidas | `SELECIONADO` ou `PROMOCAO_PENDENTE` com `janelaExpiraEm <= agora` → `EXPIRADO`, dispara a próxima onda da cascata |
| 2 | Contestação encerrada | Falta registrada, `contestacaoExpiraEm <= agora`, sem contestação aberta → aplica reputação, marca `reputacaoAplicadaEm` |
| 3 | Avaliação cega | Ambos enviaram, ou prazo de 7 dias venceu → preenche `liberadaEm` |
| 4 | Ciclo da vaga | `CONFIRMADA` com `dataInicio <= agora` → `EM_ANDAMENTO`; `EM_ANDAMENTO` com `dataFim <= agora` → `CONCLUIDA` |
| 5 | Agregados | Recalcula os denormalizados dos perfis afetados |
| 6 | Fila de envio | Notificações pendentes → e-mail e SMS, marcando `emailEnviadoEm` / `smsEnviadoEm` |

**Requisitos não negociáveis:**

- **Idempotência.** Rodar duas vezes na mesma linha não pode produzir efeito
  diferente de rodar uma vez. O worker pode reiniciar no meio.
- **Instância única** via advisory lock do Postgres:
  `SELECT pg_try_advisory_lock(...)` no início da passagem. Duas instâncias
  promovendo o mesmo suplente é o cenário a evitar.
- **Cada tarefa isolada.** Falha em uma não pode abortar as outras.
- **Log estruturado por passagem**: quantas linhas cada tarefa tocou. É a única
  forma de perceber que uma delas parou de funcionar.

---

## 7. Autenticação e autorização

**Autenticação** com Google (OAuth) e e-mail/senha. Duas opções válidas:

- **Auth.js** — gratuito, sem fornecedor externo, muito documentado com Next.js.
  Boa escolha por ser web-only.
- **Clerk** — economiza os fluxos de verificação e recuperação, faixa gratuita
  ampla, mas é dependência de terceiro.

Qualquer das duas: o modelo guarda **nossa própria** tabela `Usuario`, ligada ao
provedor por `authProviderId`. Nunca dependa da tabela do provedor para regra de
negócio, e nunca use o e-mail como chave — ele muda.

**Verificações** (§ 4 de `PROJETO.md`): e-mail por link, telefone por OTP via
SMS, CNPJ pela BrasilAPI recusando situação cadastral diferente de ativa.
**Perfil não verificado não publica vaga nem demonstra interesse** — pode
navegar e visualizar.

**Autorização** em três níveis, sempre explícita no procedimento tRPC:

1. Está autenticado?
2. O perfil ativo é do tipo que essa ação exige?
3. O recurso pertence a ele? (a vaga é do estabelecimento dele, a candidatura é
   dele)

O nível 3 é o que mais escapa. Nunca confie no `id` vindo do cliente sem
confirmar a posse.

---

## 8. Serviços externos

| Serviço | Uso | Endpoint / observação |
|---|---|---|
| **BrasilAPI** | CNPJ e situação cadastral | `GET https://brasilapi.com.br/api/cnpj/v1/{cnpj}` — gratuito, sem chave. Guarde `razaoSocial`, `nomeFantasia` e `situacaoCadastral` retornados; não aceite digitação livre do nome |
| **IBGE** | Municípios | `GET https://servicodados.ibge.gov.br/api/v1/localidades/estados/SC/municipios` — carga única no seed |
| **Geocodificação** | Centroide de bairro | Nominatim/OSM, respeitando a política de uso. Carga única, resultado no seed. **Confira Araranguá manualmente** |
| **Resend** | E-mail transacional | Domínio verificado antes do piloto, senão cai em spam |
| **SMS** | OTP e promoção de suplente | Único custo variável. Teto por número e por dia |
| **Cloudflare R2** | Fotos de perfil | URL assinada para upload; nunca aceite upload direto sem validar tipo e tamanho |

**Regra para toda integração externa:** um adaptador em `apps/web/src/lib/`, com
interface própria, timeout explícito e comportamento definido para falha. Uma
consulta de CNPJ fora do ar não pode derrubar o cadastro — enfileire e informe o
usuário. Nenhuma chamada externa dentro de transação de banco.

---

## 9. Variáveis de ambiente

Validadas com Zod na inicialização (`src/env.ts`), falhando cedo e com mensagem
clara. Aplicação que sobe com variável faltando é bug que aparece só em produção.

```ini
NODE_ENV=development
TZ=UTC                          # datas em UTC no servidor, sempre

APP_URL=http://localhost:3000

# Banco
DATABASE_URL=postgresql://...    # com pooling, se houver
DIRECT_URL=postgresql://...      # conexão direta, para prisma migrate

# Auth
AUTH_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# E-mail
RESEND_API_KEY=
EMAIL_FROM="TrampoExpress <nao-responda@dominio.com.br>"

# SMS
SMS_PROVIDER=zenvia
SMS_API_KEY=
SMS_FROM=
SMS_LIMITE_DIARIO_POR_NUMERO=5

# Arquivos
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=

# Worker
WORKER_HABILITADO=true
WORKER_INTERVALO_SEGUNDOS=60
```

Nunca comite `.env`. Mantenha `.env.example` atualizado — é o que o agente lê
para saber que uma variável existe.

---

## 10. Bootstrap

Do zero ao rodando:

```bash
pnpm install

cp .env.example .env            # preencha DATABASE_URL e AUTH_SECRET

pnpm db:migrate                 # aplica schema + invariantes.sql
pnpm db:seed                    # categorias, municípios, bairros, Configuracao

pnpm dev                        # aplicação em :3000
pnpm worker:dev                 # worker em outro terminal
```

Scripts esperados na raiz:

| Script | Faz |
|---|---|
| `dev` | Next.js em modo desenvolvimento |
| `worker:dev` | Worker com recarga automática |
| `build` | Build de produção de todos os pacotes |
| `typecheck` | `tsc --noEmit` em todo o monorepo |
| `lint` | ESLint, incluindo as regras de fronteira de camada |
| `test` | Vitest — unitários e integração |
| `test:e2e` | Playwright |
| `db:migrate` | `prisma migrate dev` |
| `db:seed` | Popula dados semente |
| `db:studio` | Prisma Studio |
| `db:reset` | Recria o banco local — **nunca apontado para produção** |

### O que o seed precisa criar

1. **18 categorias** dos três grupos (lista em `PROJETO.md` § 11)
2. **Municípios** da região piloto, código IBGE como `id`
3. **Bairros** com centroide geocodificado
4. **`Configuracao`** com todas as chaves de `RULES.md` § 13, incluindo
   `cobranca_ativa=false` e `janela_promocao_minutos=45`
5. **Planos** cadastrados e inativos, para a estrutura existir desligada
6. Em desenvolvimento: dois estabelecimentos e cinco freelancers de exemplo, com
   vagas em estados variados — dá para testar a cascata sem cadastrar na mão

---

## 11. Testes

Quando a IA escreve o código, o teste deixa de confirmar o que já se sabia e
passa a ser **como o erro é descoberto**. A lista obrigatória está em
`RULES.md` § 16; a forma é esta:

| Nível | Ferramenta | Escopo |
|---|---|---|
| Unitário | Vitest, sem banco | Tudo em `packages/core` |
| Integração | Vitest + Postgres de teste | Repositórios, transações, invariantes |
| Ponta a ponta | Playwright | O fluxo crítico completo |

**Os três testes de integração que mais importam:**

1. **Corrida de dois titulares** — duas confirmações simultâneas na mesma vaga;
   uma precisa falhar. É o teste que prova que o índice único parcial existe e
   funciona.
2. **Idempotência do worker** — rodar duas passagens seguidas não muda o
   resultado.
3. **Vazamento de privacidade** — varre as respostas das rotas públicas atrás
   dos campos de `RULES.md` § 8. Não pode ser desabilitado.

Funções de `core` recebem `agora: Date` por parâmetro em vez de chamar
`new Date()`. Sem isso não há como testar janela de tempo.

---

## 12. Deploy

| Item | Como |
|---|---|
| Aplicação | Railway, `next start` em processo longo (não serverless) |
| Worker | Segundo serviço no mesmo projeto, cron de 1 minuto |
| Banco | Postgres gerenciado do Railway, backup automático ativado |
| Migrações | `prisma migrate deploy` no passo de release, nunca `migrate dev` |
| Ambientes | `production` e `preview` por branch |
| Segredos | Variáveis do Railway; nada de segredo no repositório |

Processo longo em vez de serverless resolve duas coisas de uma vez: cron de um
minuto sem depender de plano específico, e nenhum problema de cold start no
tempo de resposta da lista de vagas.

**Antes do primeiro deploy real:** domínio de e-mail verificado, backup do banco
testado com uma restauração, e um endpoint de saúde que o worker também exponha —
worker parado em silêncio é a falha mais difícil de perceber neste sistema.

---

## 13. Decisões registradas

Ficam aqui para não serem desfeitas por engano em nenhuma sessão futura.

| # | Decisão | Alternativa rejeitada | Por quê |
|---|---|---|---|
| 1 | Aplicação web, sem app nativo | React Native / Expo | Elimina loja, revisão da Apple e um segundo cliente para manter em sincronia. Custa notificação mais fraca, compensada em #6 |
| 2 | Monolito em monorepo | Serviços separados | Agente de IA perde o fio entre repositórios e inventa contratos. Nenhuma escala justifica separar |
| 3 | tRPC | REST + OpenAPI | Contrato verificado pelo compilador; mantém a porta aberta para um app sem reescrever a API |
| 4 | PostgreSQL relacional | MongoDB | Domínio movido a estado, com integridade referencial que importa de verdade |
| 5 | Cron de 1 minuto varrendo colunas de vencimento | Fila com Redis, `setTimeout` | Idempotente, sobrevive a restart, sem infraestrutura extra. Fila só se a escala pedir |
| 6 | Janela de promoção de **45 min** | 30 min da especificação original | Os 30 assumiam push nativo. Sem app, o aviso vai por e-mail, SMS e badge — mais lentos. Configurável; volte a 30 quando houver app |
| 7 | SMS apenas na promoção de suplente | SMS em todos os eventos | Único evento crítico em tempo e único canal com custo por envio |
| 8 | Uma posição por vaga | Campo de quantidade | Quantidade complicaria todas as invariantes de titular e suplente. Seis pessoas = seis vagas |
| 9 | Ranking determinístico com pesos em tabela | Aprendizado de máquina | Sem volume de dado para aprender nada. Ajustável sem deploy |
| 10 | Comparecimento registrado manualmente | Check-in por GPS | Menos complexidade e evita caracterizar controle sobre a execução do serviço |
| 11 | Bairro declarado + centroide | GPS do dispositivo | Resolve cadastro em um lugar e trabalho em outro, e reduz a superfície de LGPD |
| 12 | Exclusão de conta por anonimização | `DELETE` em cascata | Preserva as avaliações emitidas a terceiros, que são reputação deles |

---

## 14. Riscos técnicos

| Risco | Mitigação |
|---|---|
| **Notificação chegando tarde na promoção** | Preço de não ter push nativo. Janela de 45 min e SMS. Monitorar a métrica de promoções expiradas: se subir, o app deixa de ser opcional |
| **Freelancer usando a web no celular** | O painel dele é mobile-first de verdade, não desktop encolhido. Testar em aparelho real e conexão ruim, não só redimensionando o navegador |
| **Geocodificação silenciosamente errada** | `CHECK` de coordenada em território brasileiro, mais conferência manual dos bairros de Araranguá |
| **O agente reescrevendo o que já funciona** | Commits pequenos e frequentes; suíte verde antes de aceitar mudança |
| **Custo de SMS crescendo sem aviso** | Teto por número e por dia, mais alerta de volume diário |
| **Worker parado em silêncio** | Endpoint de saúde e log estruturado por passagem, com alerta se nenhuma passagem for registrada em 5 minutos |
| **Regra de negócio vazando para a UI** | Regras de fronteira como erro de lint, não como acordo |
