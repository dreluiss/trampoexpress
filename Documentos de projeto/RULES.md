# RULES.md — TrampoExpress

> Este arquivo é lido antes de qualquer alteração no código. Ele descreve o
> domínio, as invariantes e os limites do projeto. Quando este documento e o
> código discordarem, **este documento está certo** e o código é o bug.
>
> Se uma tarefa parecer exigir violar alguma regra daqui, pare e pergunte em
> vez de contornar.

---

## 1. O que é o produto

Marketplace de dois lados que conecta prestadores de serviço avulsos
(**freelancers**) a comércios (**estabelecimentos**) que precisam de mão de obra
por curta duração — um turno, um dia, uma semana. Piloto em Araranguá/SC.

Três frases que explicam quase todas as decisões abaixo:

1. **A plataforma vende o encontro, não a transação.** Ela não processa
   pagamento, não define preço e não negocia carga horária.
2. **Os termos são fechados pelo estabelecimento na publicação.** O freelancer
   aceita ou recusa; não existe contraproposta.
3. **Nenhum dado de contato circula antes do aceite mútuo.** É o que impede a
   negociação de migrar para fora da plataforma.

Aplicação **somente web** neste momento. Não existe app nativo, não existe
publicação em loja, e não há push nativo — ver § 10 sobre o efeito disso na
suplência.

---

## 2. Stack e onde cada coisa mora

```
apps/web        Next.js (App Router) — UI dos dois perfis + API tRPC
apps/worker     processo separado, cron de 1 minuto
packages/core   regras de negócio puras — sem I/O, sem framework
packages/db     schema.prisma, client e migrações
packages/shared schemas Zod, tipos e constantes
```

Regras de fronteira, sem exceção:

- **Nada em `core` importa Prisma, Next ou React.** Se uma função precisa do
  banco para ser testada, ela está na camada errada.
- **Nada fora de `packages/db` importa `@prisma/client` diretamente.** Acesso ao
  banco passa pelos repositórios exportados por `db`.
- **Nenhuma regra de negócio dentro de componente React ou de route handler.**
  O handler valida entrada, chama `core`, persiste e devolve.
- **`shared` não importa nada dos outros pacotes.** É a base da pirâmide.

Antes de criar um arquivo novo, procure onde a responsabilidade já mora. Função
duplicada em dois pacotes é o erro mais caro deste projeto.

---

## 3. Vocabulário do domínio

Código de domínio é escrito **em português**. Código de infraestrutura segue a
convenção da biblioteca (`createTRPCRouter`, `useQuery`, `middleware`).
Não traduza os termos abaixo — a inconsistência entre `job`/`vaga`/`gig` é o
tipo de ruído que faz duas partes do sistema deixarem de conversar.

| Termo | Significa |
|---|---|
| **Vaga** | Oportunidade publicada por um estabelecimento, com termos fechados |
| **Candidatura** | Vínculo entre uma vaga e um freelancer. Uma linha por par |
| **Interesse** | Freelancer entrou no pool de candidatos da vaga |
| **Convite** | Estabelecimento chamou um freelancer específico |
| **Seleção** | Estabelecimento escolheu quem é titular e quem é suplente |
| **Titular** | Quem foi escolhido para trabalhar |
| **Suplente** | Reserva confirmada, acionado se o titular falhar |
| **Aceite mútuo** | Estabelecimento selecionou **e** freelancer confirmou os termos |
| **Cascata** | Oferta automática ao próximo candidato quando o suplente cai |
| **Onda** | Cada tentativa da cascata. Máximo de 3 |
| **Janela** | Prazo para responder a uma seleção ou promoção |
| **Comparecimento** | Registro de que o freelancer apareceu |
| **Falta** | Não comparecimento, sujeito a contestação |
| **Parceria** | Histórico entre um estabelecimento e um freelancer (Carteira de Conexões) |
| **Trampo** | Um trabalho concluído |

---

## 4. Convenções de código

- TypeScript em modo `strict`. `any` é proibido; use `unknown` e estreite.
- Toda entrada de API validada com Zod, no schema definido em `shared`.
- Nomes de tabela e coluna em `snake_case` (via `@map`), modelos e campos do
  Prisma em `camelCase` português.
- Datas sempre em **UTC** no banco e na API. Conversão para
  `America/Sao_Paulo` acontece só na renderização.
- Erros de domínio são tipos, não `throw new Error("string")`. Use um union
  discriminado em `core` e traduza para código HTTP na borda.
- Funções de `core` são puras e determinísticas: recebem `agora: Date` como
  parâmetro em vez de chamar `new Date()` internamente. Sem isso não dá para
  testar janela de tempo.

---

## 5. Máquina de estados: Vaga

```
RASCUNHO ──► PUBLICADA ──► EM_SELECAO ──► CONFIRMADA ──► EM_ANDAMENTO ──► CONCLUIDA
                │              │              │               │
                └──────────────┴──────────────┴───────────────┴──────► CANCELADA
```

| De | Para | Quando |
|---|---|---|
| RASCUNHO | PUBLICADA | Estabelecimento publica; exige perfil verificado |
| PUBLICADA | EM_SELECAO | Primeira candidatura registrada |
| EM_SELECAO | CONFIRMADA | Titular confirmou os termos (aceite mútuo) |
| CONFIRMADA | EM_ANDAMENTO | `dataInicio` alcançada (worker) |
| EM_ANDAMENTO | CONCLUIDA | `dataFim` alcançada (worker) |
| qualquer | CANCELADA | Cancelamento pelo estabelecimento ou cascata esgotada |

**Proibido**: voltar de CONCLUIDA ou CANCELADA para qualquer outro estado.
Reabrir uma vaga significa criar uma vaga nova.

Uma vaga tem **exatamente uma posição** no MVP. Precisar de seis pessoas
significa publicar seis vagas. Não introduza campo de quantidade sem revisar
todas as invariantes de titular e suplente.

---

## 6. Máquina de estados: Candidatura

```
CONVIDADO ──► INTERESSE ──► SELECIONADO ──► CONFIRMADO ──► COMPARECEU
                                                  │              
                                                  └──► NAO_COMPARECEU

SUPLENTE CONFIRMADO ──► PROMOCAO_PENDENTE ──► CONFIRMADO (como TITULAR)

terminais: RECUSADO · EXPIRADO · NAO_SELECIONADO · CANCELADO
```

| De | Para | Quando |
|---|---|---|
| — | CONVIDADO | Estabelecimento convida um freelancer específico |
| CONVIDADO | INTERESSE | Freelancer aceita ser considerado |
| CONVIDADO | RECUSADO | Freelancer declina o convite |
| — | INTERESSE | Freelancer demonstra interesse por conta própria |
| INTERESSE | SELECIONADO | Estabelecimento escolhe; define `papel` e `janelaExpiraEm` |
| INTERESSE | NAO_SELECIONADO | Vaga preenchida por outro |
| SELECIONADO | CONFIRMADO | Freelancer aceita os termos dentro da janela |
| SELECIONADO | RECUSADO | Freelancer recusa — **sem penalidade** |
| SELECIONADO | EXPIRADO | Janela venceu sem resposta (worker) |
| CONFIRMADO | PROMOCAO_PENDENTE | Suplente acionado porque o titular caiu |
| CONFIRMADO | CANCELADO | Desistência após confirmar — penalidade conforme § 7 |
| CONFIRMADO | COMPARECEU / NAO_COMPARECEU | Registro do estabelecimento |
| PROMOCAO_PENDENTE | CONFIRMADO | Suplente confirma; `papel` vira TITULAR |
| PROMOCAO_PENDENTE | RECUSADO | Recusa por conflito de agenda — **sem penalidade** |
| PROMOCAO_PENDENTE | EXPIRADO | Janela venceu (worker) |

Toda transição acontece **dentro de uma transação**, com `SELECT ... FOR UPDATE`
na linha da vaga, e grava uma linha em `LogTransicao`. Sem exceção.

---

## 7. Suplência, cascata e faltas

**Regras que não podem ser flexibilizadas:**

1. Ser suplente **não bloqueia** o freelancer de se candidatar ou confirmar
   outras vagas no mesmo período. Sem isso ninguém aceita ser reserva.
2. Recusar promoção **nunca** gera penalidade de reputação.
3. A cascata oferece ao próximo candidato mais bem ranqueado, em até **3 ondas**.
   Esgotadas as ondas, a vaga volta ao estabelecimento com aviso — não é
   cancelada automaticamente.
4. Um único titular ativo e um único suplente ativo por vaga. Isto é travado por
   índice único parcial no banco; não confie apenas na checagem em código.

**Promoção**: quando o titular cai, o suplente vai para `PROMOCAO_PENDENTE` com
`janelaExpiraEm = agora + janela_promocao_minutos`. Se confirmar, `papel` vira
TITULAR e o registro anterior já deve estar em estado terminal — a ordem das
operações importa, ou o índice único rejeita a atualização.

**Comparecimento**: registrado manualmente pelo estabelecimento. Nunca por GPS,
código de check-in ou controle de ponto — além de complexidade desnecessária,
isso reforça a ideia de controle sobre a execução do serviço, que é exatamente o
que o posicionamento jurídico evita.

**Contestação**: o freelancer tem 48h para contestar uma falta. A reputação só é
afetada depois que a janela vence sem contestação, ou depois que o chamado é
resolvido. `reputacaoAplicadaEm` marca isso.

**Cancelamento** (mesma lógica espelhada para os dois lados):

| Antecedência | Consequência |
|---|---|
| > 24h | Sem penalidade |
| 24h a 4h | Registro no histórico, peso leve na confiabilidade |
| < 4h ou ausência | Tratado como falta, aciona o suplente |

---

## 8. Privacidade — os campos que nunca vazam

Esta é a regra de segurança mais importante do sistema. **Antes do aceite mútuo**
na vaga em questão, a API não pode devolver, em nenhuma rota, em nenhuma
projeção, em nenhum e-mail e em nenhuma notificação:

| Campo | Observação |
|---|---|
| `Usuario.email` | De qualquer das partes |
| `Usuario.telefone` | De qualquer das partes |
| `PerfilFreelancer.nomeCompleto` | Use `nomeExibicao` |
| `PerfilEstabelecimento.logradouro`, `numero`, `complemento`, `cep` | Só bairro e município |
| `Vaga.logradouro`, `numero`, `complemento` | Só bairro e município |

O que **pode** circular antes do aceite: nome fantasia, razão social, ramo,
bairro, município, reputação, distância aproximada, e o `nomeExibicao` com foto
do freelancer.

Implementação: os seletores Prisma dessas rotas usam `select` explícito, nunca
`include` amplo nem retorno do objeto inteiro. Existe um teste que percorre as
respostas das rotas públicas procurando esses campos — ele não pode ser
desabilitado.

Regra derivada: **texto livre não vira canal de contato.** Antes do aceite só
existe pergunta objetiva sobre a vaga, com resposta pública a todos os
interessados. O chat só abre depois do aceite mútuo. Campos de texto passam por
detecção de padrão de telefone e e-mail, que **avisa** o usuário sem bloquear.

---

## 9. Dinheiro, datas e unidades

- **Dinheiro sempre em centavos, `Int`.** Nunca `Float`, nunca `Decimal`, nunca
  string. Formatação para "R$ 150,00" acontece só na renderização.
- **Distância** é calculada por Haversine entre centroides de bairro. É
  aproximada por definição: a interface sempre escreve "aprox. X km".
- **Nenhuma coordenada de usuário é armazenada.** Só a referência ao bairro
  declarado. Não colete GPS.
- **Telefone** em E.164 sem o `+` (ex.: `5548999998888`). **CNPJ** só dígitos,
  14 caracteres. Ambos com CHECK no banco.

---

## 10. O worker

`apps/worker` roda a cada minuto e é o único lugar onde o tempo dispara
mudanças de estado.

**Proibido agendar com `setTimeout`, `setInterval` ou fila em memória.** Isso
funciona em desenvolvimento e perde tudo no primeiro deploy — o suplente
simplesmente nunca é promovido, e ninguém percebe até faltar gente no turno.
O padrão é: gravar o vencimento numa coluna, varrer o que venceu.

Cada passagem do worker:

1. Candidaturas em `SELECIONADO` ou `PROMOCAO_PENDENTE` com
   `janelaExpiraEm <= agora` → `EXPIRADO`, e dispara a próxima onda da cascata.
2. Candidaturas com falta registrada e `contestacaoExpiraEm <= agora` sem
   contestação aberta → aplica reputação, marca `reputacaoAplicadaEm`.
3. Avaliações onde ambos os lados enviaram, ou onde o prazo de 7 dias venceu →
   preenche `liberadaEm`.
4. Vagas `CONFIRMADA` com `dataInicio <= agora` → `EM_ANDAMENTO`.
   Vagas `EM_ANDAMENTO` com `dataFim <= agora` → `CONCLUIDA`.
5. Recalcula os agregados denormalizados dos perfis afetados.

Toda operação é **idempotente**: rodar duas vezes na mesma linha não pode
produzir efeito diferente de rodar uma vez. O worker pode reiniciar no meio.

Use um advisory lock do Postgres para garantir uma única instância em execução.

---

## 11. Ranking

Vive em `packages/core/ranking.ts` como função pura. **Duas camadas:**

**Filtros rígidos** — a oportunidade só entra na lista se todos passarem:
município ou bairro dentro do raio declarado, ao menos uma categoria em comum,
disponibilidade compatível com data e turno, perfil verificado e sem restrição
ativa.

**Pontuação** — pesos vindos da tabela `Configuracao`, nunca constantes no
código:

| Critério | Chave de configuração | Padrão |
|---|---|---|
| Parceria prévia com o estabelecimento | `ranking_peso_parceria` | 30 |
| Taxa de comparecimento | `ranking_peso_comparecimento` | 25 |
| Reputação média | `ranking_peso_reputacao` | 20 |
| Compatibilidade de categorias | `ranking_peso_categoria` | 15 |
| Proximidade | `ranking_peso_proximidade` | 10 |
| Recência da publicação | — | desempate |

**Cold start** — sem isso o marketplace congela e para de absorver oferta:
freelancer com menos de 3 avaliações entra com nota neutra **4,0** em vez de
zero, e recebe bônus de visibilidade nas 5 primeiras candidaturas, com selo
"novo na plataforma" explicando o motivo ao estabelecimento. O mesmo vale para
estabelecimento recém-cadastrado.

A pontuação usada numa seleção é congelada em `Candidatura.pontuacaoSnapshot`,
para auditar depois por que aquela lista tinha aquela ordem.

---

## 12. Reputação

- Média das **últimas 20 avaliações** recebidas, com peso maior para as dos
  últimos 90 dias.
- A nota só é **exibida** a partir de 3 avaliações. Abaixo disso, a interface
  mostra "ainda sem avaliações suficientes" — não mostra zero, não mostra vazio.
- Avaliação é **cega**: nenhuma das partes vê a nota recebida antes de enviar a
  sua. `liberadaEm` controla isso e é preenchido pelo worker.
- Prazo de 7 dias para avaliar após a conclusão.

**Limite de candidaturas simultâneas** — regido por reputação, nunca por
pagamento:

| Situação | Limite |
|---|---|
| Recém-verificado, sem histórico | 3 |
| A partir de 3 comparecimentos confirmados | 5 |
| Nota ≥ 4,5 com no mínimo 5 avaliações | 8 |
| 2+ faltas não justificadas em 60 dias | 1 (via `restritoAte`) |

---

## 13. Configuração

Chaves obrigatórias em `Configuracao`, semeadas na migração inicial:

| Chave | Padrão | Observação |
|---|---|---|
| `cobranca_ativa` | `false` | Piloto é gratuito para os dois lados |
| `janela_selecao_minutos` | `120` | Prazo para o selecionado aceitar os termos |
| `janela_promocao_minutos` | `45` | **45, não 30** — ver nota abaixo |
| `cascata_max_ondas` | `3` | |
| `contestacao_horas` | `48` | |
| `prazo_avaliacao_dias` | `7` | |
| `ranking_peso_*` | ver § 11 | |
| `cold_start_nota_neutra` | `4.0` | |
| `cold_start_candidaturas_bonus` | `5` | |

**Sobre os 45 minutos**: a especificação original previa 30, contando com push
nativo. Como a aplicação é web, o aviso de promoção chega por e-mail, SMS e
badge in-app — todos mais lentos e menos confiáveis que push. A janela mais
larga compensa isso. Quando existir app nativo, reduza para 30.

**Notificação por evento** (aplicação web):

| Evento | Canais |
|---|---|
| Promoção de suplente | in-app + e-mail + **SMS** — é o único crítico em tempo |
| Seleção para uma vaga | in-app + e-mail |
| Nova vaga compatível de um parceiro | in-app + e-mail |
| Avaliação pendente, lembretes | in-app + e-mail |

SMS é o único canal com custo por envio. Aplique teto por número e por dia.

---

## 14. LGPD

- **Exclusão de conta é anonimização, não `DELETE`.** Preenche
  `Usuario.anonimizadoEm`, substitui dados identificáveis por marcadores, mantém
  as avaliações já emitidas a terceiros para não corromper a reputação deles.
- Toda aceitação de termos grava linha em `TermoAceite` com tipo, versão,
  timestamp e IP. Consentimento de marketing é registro **separado** do aceite
  dos termos de uso.
- Exportação de dados do titular é funcionalidade do MVP, não fase 2.
- Minimização: foto de perfil é opcional, CPF não é coletado, GPS não é coletado.

---

## 15. Proibições explícitas

1. `setTimeout` ou fila em memória para agendar regra de negócio.
2. `Float` para dinheiro.
3. Regra de negócio em componente React ou em route handler.
4. Acesso ao Prisma fora de `packages/db`.
5. Import de Prisma, Next ou React dentro de `packages/core`.
6. Retornar objeto inteiro do banco em rota pública — sempre `select` explícito.
7. Expor qualquer campo da tabela do § 8 antes do aceite mútuo.
8. Constante de peso de ranking hardcoded no código.
9. Chat livre entre as partes antes do aceite mútuo.
10. Check-in por GPS, controle de ponto ou qualquer mecanismo de controle da
    execução do serviço.
11. Sugerir faixa de valor, média de mercado ou qualquer coisa que pareça a
    plataforma participando da formação de preço.
12. Transição de estado fora de transação, ou sem gravar `LogTransicao`.

---

## 16. Testes obrigatórios

Quando a IA escreve o código, o teste deixa de confirmar o que já se sabia e
passa a ser como o erro é descoberto. Estes não são opcionais:

**Unitários em `core`** (Vitest, sem banco):

- Pontuação do ranking, incluindo cold start e empate.
- Máquina de estados da candidatura: toda transição permitida e, principalmente,
  toda transição proibida rejeitada.
- Cascata: suplente recusa, suplente expira, esgotamento das 3 ondas.
- Política de cancelamento nas três faixas de antecedência.
- Cálculo de reputação com menos de 3 avaliações, com exatamente 20 e com mais.

**Integração** (banco de teste real):

- Corrida de dois titulares: duas confirmações simultâneas na mesma vaga, uma
  precisa falhar.
- Idempotência do worker: rodar duas vezes seguidas não muda o resultado.
- Vazamento de privacidade: varre as respostas das rotas públicas atrás dos
  campos do § 8.

**Ponta a ponta** (Playwright): publicar vaga → candidatar → selecionar →
confirmar → concluir → avaliar.

---

## 17. Definição de pronto

Uma tarefa só está pronta quando:

- [ ] Compila com `strict` sem erro e sem `any`.
- [ ] Entrada validada com Zod na borda.
- [ ] Teste novo cobrindo o caminho feliz e ao menos um caso de borda.
- [ ] Suíte inteira verde.
- [ ] Nenhuma regra do § 15 violada.
- [ ] Se mexeu em estado: transação, `LogTransicao` e teste da transição proibida.
- [ ] Se mexeu em rota pública: conferido contra a tabela do § 8.
- [ ] Se mexeu no schema: migração criada, e invariantes do `invariantes.sql`
      ainda aplicáveis.
- [ ] Evento de métrica gravado, se a ação for uma das medidas no piloto.

---

## 18. Métricas do piloto

Instrumentadas desde a fase 1, gravadas em `EventoMetrica`. Sem isso o piloto
começa cego.

| Métrica | Definição | Meta inicial |
|---|---|---|
| Taxa de preenchimento | Vagas publicadas que chegam a CONFIRMADA | 70% |
| Tempo até 1ª candidatura | Mediana publicação → primeiro interesse | < 2h |
| Tempo até confirmação | Mediana publicação → aceite mútuo | < 24h |
| Taxa de comparecimento | Confirmações que viram COMPARECEU | 90% |
| Candidatos por vaga | Mediana de interessados | ≥ 3 |
| Retenção do estabelecimento | Publica 2ª vaga em 30 dias | 50% |
| Retenção do freelancer | 2º trampo em 30 dias | 40% |

Candidatos por vaga abaixo de 3 significa que o estabelecimento não tem escolha
real — é alerta, mesmo com a taxa de match parecendo saudável.
