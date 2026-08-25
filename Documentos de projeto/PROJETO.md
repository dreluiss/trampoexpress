# PROJETO.md — TrampoExpress

> **O que é este arquivo.** Contexto de produto e de domínio. Responde *o que
> estamos construindo e por quê*. Leia antes de escrever qualquer código.
>
> **Mapa dos documentos:**
>
> | Arquivo | Responde |
> |---|---|
> | `PROJETO.md` (este) | O que é o produto, para quem, com que regras de negócio |
> | `ARQUITETURA.md` | Como o sistema é montado, com que stack, em que camadas |
> | `RULES.md` | O que o código pode e não pode fazer — invariantes e proibições |
> | `packages/db/schema.prisma` | O modelo de dados, fonte da verdade |
> | `packages/db/prisma/migrations/*/invariantes.sql` | Travas que o Prisma não expressa |
>
> Em caso de conflito, a ordem de autoridade é: `RULES.md` → `PROJETO.md` →
> `ARQUITETURA.md` → código.

---

## 1. Resumo

| | |
|---|---|
| **Produto** | TrampoExpress |
| **Categoria** | Marketplace de dois lados para trabalho avulso de curta duração |
| **Público** | Freelancers / prestadores avulsos e estabelecimentos comerciais |
| **Praça piloto** | Araranguá/SC e municípios do entorno (Içara, Criciúma, Sombrio, Turvo) |
| **Plataforma** | Aplicação **web responsiva, mobile-first**. Sem app nativo neste momento |
| **Monetização no piloto** | **Gratuita para os dois lados** |
| **Estágio** | MVP, pré-desenvolvimento |
| **Empresa** | Webmais Sistemas |

---

## 2. O problema

Contratar alguém por um turno ou um dia é mais difícil do que deveria ser.

Um restaurante que perde o garçom na véspera do fim de semana, uma loja que
precisa de reforço no caixa em data comemorativa, um bar que abre com equipe
incompleta — hoje isso se resolve por indicação pessoal e grupos de mensagem,
com alcance limitado a quem o dono já conhece. Se ninguém do grupo responde, o
turno abre com falta.

Do outro lado, quem quer trabalhar por diária depende de estar no grupo certo no
momento certo. Não existe histórico, não existe reputação que o acompanhe, e
nada garante que o valor e o horário combinados sejam os mesmos na hora de
comparecer.

## 3. O princípio orientador

> **A plataforma vende o encontro, não a transação.**

Toda decisão de produto e de monetização deriva dessa frase. Três consequências
diretas, que aparecem em quase todas as regras abaixo:

1. **A plataforma não toca em dinheiro.** Não processa pagamento, não faz split,
   não retém comissão. O acerto financeiro é direto entre as partes.
2. **A plataforma não negocia.** Os termos — valor, turno, duração — são
   definidos pelo estabelecimento na publicação. O freelancer aceita ou recusa.
   Não existe contraproposta.
3. **Nenhum dado de contato circula antes do aceite mútuo.** É o que impede a
   conversa de migrar para fora antes de existir acordo.

---

## 4. Os dois perfis

A autenticação é unificada e o perfil é escolhido no primeiro acesso. O modelo
de dados permite que um mesmo usuário tenha os dois perfis no futuro; no MVP
apenas um está ativo por vez (`Usuario.tipoAtivo`).

### Freelancer

| | |
|---|---|
| Visão principal | Feed de vagas compatíveis, propostas em aberto, reputação acumulada |
| Ação primária | Demonstrar interesse e gerenciar disponibilidade |
| Onboarding | Três telas: identificação, categorias de atuação, área e disponibilidade |
| Verificação | E-mail por link e telefone por SMS |
| Custo | Gratuito. Limite de candidaturas simultâneas regido por reputação |

### Estabelecimento

| | |
|---|---|
| Visão principal | Vagas publicadas, candidatos em análise, histórico de contratações |
| Ação primária | Publicar vaga com termos fechados e selecionar titular e suplente |
| Verificação | E-mail, telefone e **CNPJ validado por API pública** |
| Custo | Gratuito no piloto. Futuro plano por número de vagas simultâneas |

### Navegação

Cinco seções fixas, pensadas para alcance com o polegar em tela de celular:
**Oportunidades**, **Histórico**, **Parcerias**, **Reputação**, **Perfil**.

---

## 5. O fluxo central

O aceite mútuo é a única fronteira do sistema. Antes dele nada de contato
circula; depois dele, contato e agenda são liberados.

```
  ┌──────────── contato e endereço OCULTOS ────────────┐ ┌── LIBERADOS ──┐
  │                                                    │ │               │
 01 ─────► 02 ─────► 03 ─────► 04 ═══════════════════════► 05 ─────► 06
Publica   Interesse  Termos   ACEITE MÚTUO              Agenda    Avaliação
a vaga    ou convite expostos (destrava o contato)      e local   mútua
  │                                                    │ │               │
  └── sem chat livre: só pergunta objetiva, pública ───┘ └─ chat aberto ─┘
```

1. **Publicação.** O estabelecimento cadastra requisitos, duração, horário e
   remuneração. Os termos já saem fechados.
2. **Interesse ou convite.** O freelancer demonstra interesse, ou o
   estabelecimento convida um perfil compatível — que então aceita ser
   considerado.
3. **Exposição de termos.** Valor e horário são apresentados formalmente para
   aceitação ou recusa, antes de qualquer compromisso de agenda.
4. **Aceite mútuo.** O estabelecimento selecionou **e** o freelancer confirmou.
   Só aqui contato e endereço completo são liberados, e o chat abre.
5. **Agendamento.** Escolha de horário ou confirmação do local de comparecimento.
6. **Avaliação bidirecional**, cega, com prazo de 7 dias.

### Comunicação entre as partes

| Momento | O que existe |
|---|---|
| Antes do aceite | Apenas pergunta objetiva sobre a vaga, com resposta **visível a todos os interessados** — o que também reduz repetição para o estabelecimento |
| Depois do aceite | Chat liberado, para coordenação operacional (onde se apresentar, o que levar, imprevisto de horário) |

Não existe chat livre antes do aceite. É o principal vetor de vazamento de
contato e contradiz a definição de que a plataforma não intermedia negociação.

---

## 6. Suplência — o diferencial do produto

Falta de última hora é o problema mais comum do trabalho por diária, e é onde a
plataforma faz algo que um grupo de mensagem não faz: **nenhum grupo de WhatsApp
arruma substituto às seis da manhã de forma automática.**

Trate a suplência como recurso de destaque na comunicação do produto, não como
detalhe operacional.

```
Titular confirmado
      │
      │ falta ou desiste
      ▼
Suplente promovido ──── confirma ────► VAGA COBERTA
(janela de 45 min)                          ▲
      │                                     │
      │ recusa ou expira                    │
      ▼                                     │
Cascata automática ──── confirma ───────────┘
(próximo mais ranqueado,
 até 3 ondas de 45 min)
      │
      │ 3 ondas sem resposta
      ▼
Devolvida ao estabelecimento
(com aviso e histórico das tentativas)
```

**Regras que não podem ser flexibilizadas:**

- Ser suplente **não bloqueia** o freelancer de se candidatar ou confirmar
  outras vagas no mesmo período. Sem isso, ninguém aceita ser reserva.
- Recusar promoção por conflito de agenda **nunca** gera penalidade.
- Máximo de **3 ondas** de cascata. Esgotadas, a vaga volta ao estabelecimento
  com aviso — não é cancelada automaticamente.
- Contrapartida do suplente: peso adicional no ranking das próximas vagas
  daquele estabelecimento, e selo de confiabilidade.

**Uma vaga tem exatamente uma posição.** Precisar de seis pessoas significa
publicar seis vagas. Isso é uma limitação deliberada do MVP: quantidade por vaga
complica todas as invariantes de titular e suplente.

### Comparecimento e faltas

O registro é **manual**, feito pelo estabelecimento na tela de conclusão. Nunca
por GPS, código de check-in ou controle de ponto — além da complexidade, isso
reforçaria a ideia de controle sobre a execução do serviço, que é exatamente o
que o posicionamento jurídico evita (§ 8).

O freelancer tem **48 horas** para contestar uma falta. A contestação abre
chamado de análise manual; o MVP não automatiza a decisão. A reputação só é
afetada depois que a janela vence sem contestação ou que o chamado é resolvido.

### Cancelamento

Espelhado para os dois lados:

| Antecedência | Consequência |
|---|---|
| Mais de 24h | Sem penalidade; a vaga volta para seleção |
| Entre 24h e 4h | Registro no histórico, peso leve na confiabilidade |
| Menos de 4h, ou ausência | Tratado como falta; aciona o suplente |

---

## 7. Privacidade como regra de produto

Não é só conformidade — é o mecanismo que sustenta o negócio. A lista exata de
campos e a forma de implementar estão em **`RULES.md` § 8**, que é normativo.

| Categoria de dado | Antes do aceite | Depois |
|---|---|---|
| Identificação do estabelecimento | Visível: nome fantasia, ramo, bairro, município, reputação | Igual |
| Identificação do freelancer | Visível: primeiro nome, foto, categorias, reputação, distância aproximada | Nome completo |
| Contato direto de qualquer parte | **Oculto**: telefone, e-mail, WhatsApp, pessoa responsável | Liberado |
| Endereço do local de trabalho | **Oculto**: apenas bairro e município | Liberado |

A assimetria é apenas de **identificação institucional**, jamais de canal de
contato. Nenhuma das partes obtém meio de contato direto antes do aceite.

### Sobre desintermediação

Este é o risco estrutural do modelo, e é honesto reconhecê-lo: como a plataforma
não intermedia pagamento, o custo de sair dela depois do primeiro contato é
quase nulo. A funcionalidade de Parcerias inclusive reconhece que relações
recorrentes existem.

A estratégia é assimétrica — **defesas leves contra o vazamento, investimento
pesado em razões para voltar.** Bloquear troca de contato por meio técnico atrasa
mas não impede, e adiciona atrito no ponto mais frágil do funil.

Razões para permanecer, em ordem de força:

1. **Reputação acumulada** — o histórico de estrelas e comparecimento é o
   currículo do freelancer e existe só dentro da plataforma. Sair é recomeçar.
2. **Recontratação em um toque** — reconvidar um parceiro conhecido precisa ser
   sensivelmente mais rápido que abrir conversa e recombinar tudo.
3. **Suplência automática** — não tem equivalente fora.
4. **Alcance** — uma publicação atinge todo o pool qualificado; o arranjo
   informal exige saber a quem perguntar.
5. **Histórico organizado** — quem trabalhou, quando, por quanto, com que nota.

A retenção de estabelecimentos em 30 dias é o termômetro direto desse risco.

---

## 8. O que a plataforma NÃO é

Diretriz de produto com implicação jurídica. **Não é parecer legal e precisa ser
validada por advogado trabalhista antes do lançamento** — é a única pendência
que bloqueia o piloto.

| A plataforma é | A plataforma não é |
|---|---|
| Canal de anúncio e descoberta de oportunidades de curta duração | Agência de trabalho temporário ou empresa de intermediação de mão de obra |
| Transportadora dos termos definidos unilateralmente pelo estabelecimento | Parte que define, sugere ou arbitra valor e jornada |
| Registro de reputação e histórico das partes | Processadora de pagamentos ou tomadora de serviços |
| Facilitadora de agendamento | Empregadora, contratante ou responsável pela execução |

**Diretrizes práticas para o produto e a comunicação:**

- **Evitar a expressão "trabalho temporário".** No Brasil o termo tem carga
  jurídica específica associada a regime regulado. Preferir "trampos",
  "serviços avulsos", "oportunidades de curta duração", "diárias". Ponto a
  confirmar com o advogado.
- **Nenhum controle sobre a execução.** Sem check-in por GPS, sem controle de
  ponto, sem ordem de serviço.
- **Sem tabela de preços.** A plataforma não sugere faixa de remuneração nem
  exibe "valor médio de mercado", o que poderia ser lido como participação na
  formação de preço.
- **Termos de uso explícitos** quanto à ausência de vínculo, à responsabilidade
  exclusiva das partes e à condição de mero conector.

---

## 9. Monetização

**O piloto é 100% gratuito para os dois lados.** A estrutura de planos existe no
modelo de dados desde o início, desligada pela chave de configuração
`cobranca_ativa = false`, para evitar migração custosa depois.

### Por que a comissão sobre a contratação foi descartada

A hipótese inicial previa percentual sobre o valor contratado. Foi abandonada
por incompatibilidade com duas outras definições do próprio produto: a
plataforma não intermedia pagamento e não participa da negociação.

Sem o dinheiro passando pela plataforma, não há como apurar nem comprovar o
valor efetivamente contratado — a comissão incidiria sobre número autodeclarado,
com as duas partes tendo incentivo alinhado para subdeclarar. Pior: comissão é
cobrada **por transação**, exatamente o evento que migra para fora assim que as
partes se conhecem.

Assinatura é cobrada **pelo acesso à descoberta**, que é o valor que a plataforma
efetivamente entrega e consegue reter.

### Quando a cobrança for ativada

Começa apenas pelo **estabelecimento**, por número de vagas simultâneas
publicadas. O lado freelancer permanece gratuito por tempo indeterminado:
marketplace de dois lados morre por escassez de oferta, e paywall no lado escasso
aperta o gargalo.

### Limite de candidaturas: reputação, não pagamento

| Situação do freelancer | Candidaturas simultâneas |
|---|---|
| Recém-verificado, sem histórico | 3 |
| A partir de 3 comparecimentos confirmados | 5 |
| Nota ≥ 4,5 com no mínimo 5 avaliações | 8 |
| 2 ou mais faltas não justificadas em 60 dias | 1 (restrição temporária) |

Há também um impedimento funcional: a suplência exige que o freelancer possa
figurar em mais de uma vaga ao mesmo tempo.

---

## 10. Localização

**Nenhuma coleta de GPS.** A área de atuação é declarada pelo usuário, não
inferida pelo dispositivo — o que resolve o problema de alguém se cadastrar num
lugar e sair de outro para o trabalho, e reduz a superfície de LGPD.

| Elemento | Definição |
|---|---|
| Freelancer declara | Município e bairro de referência, raio aceito (5, 10, 20, 50 ou 100 km) e, opcionalmente, municípios adicionais |
| Vaga exige | Município e bairro obrigatórios; endereço completo em campo separado, não exibido publicamente |
| Distância | Haversine entre os centroides dos bairros |
| Exibição | Sempre aproximada — "aprox. 6 km de você" |
| Uso no ranking | Critério de pontuação, nunca filtro rígido isolado |

Bairros são carga estática: geocodificados uma única vez na importação. Para a
praça piloto o volume é pequeno o bastante para tratar como dado semente.
**Confira manualmente os centroides de Araranguá** antes de confiar na distância
exibida — geocodificação em lote erra em silêncio.

---

## 11. Taxonomia de categorias

Lista **fechada e curada**. Texto livre inviabiliza busca, filtro e ranking.

| Alimentação e bebidas | Comércio e varejo | Serviços e eventos |
|---|---|---|
| Garçom / Garçonete | Atendente de balcão | Auxiliar de limpeza |
| Auxiliar de cozinha | Operador de caixa | Portaria e controle de acesso |
| Chapeiro | Repositor de mercadorias | Montagem e desmontagem de eventos |
| Barman / Barista | Estoquista | Recepcionista |
| Cozinheiro | Promotor de vendas | Entregador |
| Auxiliar de copa | Empacotador | Auxiliar geral |

Grupos correspondem ao enum `GrupoCategoria`: `ALIMENTACAO`, `COMERCIO`,
`SERVICOS_EVENTOS`.

**Campo "Outros"** deve existir com texto livre, gravado em `SugestaoCategoria`.
O valor digitado **não alimenta busca nem ranking** — serve como insumo de
análise: é lendo o que as pessoas escrevem ali que se decide quais categorias
criar na versão seguinte, a partir da demanda real.

### Onboarding do freelancer

Cada campo adicional derruba a conversão de cadastro. Máximo **três telas**;
capture só o que o ranking precisa para funcionar.

| Etapa | Campos | Obrigatório |
|---|---|---|
| 1 — Identificação | Nome, telefone para verificação, foto | Foto é opcional |
| 2 — Atuação | Categorias (múltipla escolha) e nível de experiência | Ao menos uma categoria |
| 3 — Área e disponibilidade | Município, bairro, raio, dias e turnos | Todos, exceto municípios adicionais |

Fora do onboarding, com barra de "complete seu perfil": descrição pessoal,
experiências anteriores, preferências de notificação.

---

## 12. Ranking e reputação

Resumo aqui; a especificação normativa está em **`RULES.md` §§ 11 e 12**.

**Não existe algoritmo de aprendizado.** Com o volume do piloto não há dado para
nada aprender. A ordenação é determinística, transparente e ajustável, com pesos
em tabela de configuração.

Duas camadas: **filtros rígidos** (área, categoria, disponibilidade, perfil
verificado) e depois **pontuação**:

| Critério | Peso |
|---|---|
| Parceria prévia com o estabelecimento | 30 |
| Taxa de comparecimento | 25 |
| Reputação média em estrelas | 20 |
| Compatibilidade de categorias | 15 |
| Proximidade aproximada | 10 |
| Recência da publicação | desempate |

Taxa de comparecimento pesa mais que a nota porque **é a ausência que o
estabelecimento realmente teme**, não o serviço mediano.

O ranking importa mais na tela do estabelecimento vendo candidatos do que na do
freelancer vendo vagas: é ali que a contratação se decide.

**Cold start é crítico.** Sem tratamento explícito, o freelancer novo nunca
aparece bem posicionado, nunca é escolhido e nunca constrói histórico — o ranking
congela e a plataforma para de absorver oferta. Quem tem menos de 3 avaliações
entra com nota neutra 4,0 em vez de zero, e recebe bônus de visibilidade nas 5
primeiras candidaturas com selo explicando o motivo. Vale igual para o
estabelecimento recém-cadastrado.

**Avaliação é cega**: nenhuma das partes vê a nota recebida antes de enviar a
sua, o que evita retaliação recíproca.

---

## 13. Escopo do MVP

### Dentro

- Login com Google e e-mail/senha, seleção de perfil, onboarding em três telas
- Verificação de e-mail, telefone e CNPJ
- Publicação, edição e cancelamento de vaga com termos fechados
- Busca com filtros de categoria, data, valor e localização
- Interesse, convite direto, exposição de termos, aceite e recusa
- Seleção de titular e suplente, promoção automática e cascata
- Registro de comparecimento com contestação de 48h
- Avaliação bidirecional cega e Carteira de Conexões
- Ranking com filtros rígidos, pesos configuráveis e cold start
- Notificações in-app, e-mail transacional e SMS na promoção de suplente
- Tema claro e escuro, exclusão e exportação de dados

### Fora

- Processamento de pagamentos, split, escrow e comissão
- Cobrança de planos — modelada, desativada no piloto
- App nativo e publicação em lojas
- KYC documental com foto de documento e selfie
- Geolocalização por GPS e cálculo de rota
- Chat livre antes do aceite mútuo
- Resolução automatizada de disputas — tratamento manual
- Recomendação por aprendizado de máquina
- Emissão de documento fiscal ou contrato entre as partes
- Sugestão de faixa de valor ou média de mercado
- Múltiplas posições por vaga

---

## 14. Fases

Cada fase termina com algo **em produção**, não com um módulo pronto na máquina.

### Fase 0 — Esqueleto andante

Objetivo: provar que o pipeline inteiro fecha antes de existir funcionalidade
que dependa dele.

- [ ] Monorepo com pnpm workspaces e as fronteiras de `ARQUITETURA.md`
- [ ] `schema.prisma` aplicado, com `invariantes.sql` na migração
- [ ] Seeds: categorias, municípios e bairros da praça piloto, chaves de
      `Configuracao`
- [ ] Autenticação com Google e e-mail, seleção de perfil no primeiro acesso
- [ ] Deploy da aplicação e do worker, com banco gerenciado
- [ ] Uma vaga criada pelo estabelecimento aparece na lista do freelancer
- [ ] CI rodando `typecheck`, `lint` e `test` em cada push

### Fase 1 — Caminho feliz do match

Publicar vaga com termos fechados, demonstrar interesse, convidar, expor termos,
aceitar, liberar contato e agenda. **A instrumentação das métricas entra aqui** —
se ficar para o fim, o piloto começa cego.

### Fase 2 — Confiabilidade

Worker de janelas, seleção de titular e suplente, promoção automática, cascata de
três ondas, registro de comparecimento com contestação, política de cancelamento.
É a fase que prova que o diferencial sobrevive a restart e a caso de borda.

### Fase 3 — Reputação e ranking

Avaliação bidirecional cega, cálculo de reputação, pontuação configurável, cold
start, Carteira de Conexões.

### Fase 4 — Notificações e conformidade

E-mails transacionais, SMS na promoção, badges in-app, exclusão e exportação de
dados, termos versionados com registro de aceite.

### Fase 5 — Piloto fechado

Três a cinco estabelecimentos reais em Araranguá. Acompanhamento semanal das
métricas e correção do que a realidade contradisser.

---

## 15. Métricas do piloto

Match sem comparecimento é match falso. Metas são ponto de partida para
discussão, não compromisso.

| Métrica | Definição | Meta inicial |
|---|---|---|
| Taxa de preenchimento | Vagas publicadas que chegam a CONFIRMADA | 70% |
| Tempo até 1ª candidatura | Mediana publicação → primeiro interesse | < 2h |
| Tempo até confirmação | Mediana publicação → aceite mútuo | < 24h |
| Taxa de comparecimento | Confirmações que viram presença registrada | 90% |
| Candidatos por vaga | Mediana de interessados | ≥ 3 |
| Retenção do estabelecimento | Publica 2ª vaga em 30 dias | 50% |
| Retenção do freelancer | 2º trampo em 30 dias | 40% |
| Promoções expiradas | Suplentes que não responderam na janela | observar |

**Dois alertas:**

- **Candidatos por vaga abaixo de 3** significa que o estabelecimento não tem
  escolha real, e a plataforma deixa de entregar valor mesmo com a taxa de match
  parecendo saudável.
- **Promoções expiradas em alta** indica que a notificação sem push nativo não
  está dando conta. Se acontecer, o app nativo deixa de ser opcional.

---

## 16. Pendências fora do código

| Pendência | Responsável | Criticidade |
|---|---|---|
| Validação jurídica do posicionamento e dos termos de uso | Advogado trabalhista | **Alta — bloqueia o lançamento** |
| Levantamento e geocodificação dos bairros da praça piloto | Desenvolvimento | Média — bloqueia o filtro de localização |
| Validação da lista de categorias com estabelecimentos locais | Produto | Média — barata de corrigir depois |
| Definição de preço e limites dos planos futuros | Produto | Baixa — não bloqueia o piloto |
| Canal de atendimento para chamados de contestação | Produto | Baixa — pode ser manual no início |

A validação jurídica independe de tecnologia e pode correr em paralelo ao
desenvolvimento.

---

## 17. Vocabulário

O glossário normativo está em **`RULES.md` § 3**. Código de domínio é escrito em
português; não traduza os termos. A inconsistência entre `job` / `vaga` / `gig` é
o tipo de ruído que faz duas partes do sistema deixarem de conversar.

Termos centrais: **vaga**, **candidatura**, **interesse**, **convite**,
**seleção**, **titular**, **suplente**, **aceite mútuo**, **cascata**, **onda**,
**janela**, **comparecimento**, **falta**, **parceria**, **trampo**.
