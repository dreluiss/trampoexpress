-- =============================================================================
-- TrampoExpress — invariantes que o schema.prisma NÃO consegue expressar
--
-- COMO USAR
--   1. npx prisma migrate dev --create-only --name invariantes
--   2. cole este conteúdo no migration.sql gerado
--   3. npx prisma migrate dev
--
-- POR QUE ISSO EXISTE
--   Regra que vive só no código é regra que alguém eventualmente contorna sem
--   perceber que contornou — inclusive um agente de IA gerando um caminho novo.
--   O banco é a última linha de defesa contra estado impossível.
--
--   Tudo aqui deve ser idempotente: usa IF NOT EXISTS ou DROP antes de criar,
--   para poder rodar de novo sem quebrar.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. UM ÚNICO TITULAR ATIVO POR VAGA
--
-- Esta é a invariante mais importante do sistema. Sem ela, duas confirmações
-- simultâneas (o titular aceitando enquanto o worker promove o suplente)
-- produzem dois titulares na mesma vaga, e o estabelecimento recebe duas
-- pessoas para um turno.
--
-- Estados considerados "ativos": o freelancer ainda está no jogo.
-- Estados terminais (RECUSADO, EXPIRADO, CANCELADO, NAO_SELECIONADO,
-- COMPARECEU, NAO_COMPARECEU) não ocupam o papel.
-- -----------------------------------------------------------------------------

DROP INDEX IF EXISTS uniq_vaga_titular_ativo;
CREATE UNIQUE INDEX uniq_vaga_titular_ativo
  ON candidatura (vaga_id)
  WHERE papel = 'TITULAR'
    AND estado IN ('SELECIONADO', 'CONFIRMADO', 'PROMOCAO_PENDENTE');


-- -----------------------------------------------------------------------------
-- 2. UM ÚNICO SUPLENTE ATIVO POR VAGA
--
-- Mesmo raciocínio. A cascata designa um suplente por vez; se dois existirem,
-- ambos recebem a promoção e ambos comparecem.
-- -----------------------------------------------------------------------------

DROP INDEX IF EXISTS uniq_vaga_suplente_ativo;
CREATE UNIQUE INDEX uniq_vaga_suplente_ativo
  ON candidatura (vaga_id)
  WHERE papel = 'SUPLENTE'
    AND estado IN ('SELECIONADO', 'CONFIRMADO', 'PROMOCAO_PENDENTE');


-- -----------------------------------------------------------------------------
-- 3. DINHEIRO
--
-- valor_centavos é Int justamente para nunca haver arredondamento de ponto
-- flutuante. O CHECK impede vaga com valor zero ou negativo, que passaria
-- despercebida na interface e quebraria o cálculo de qualquer relatório.
-- Teto de R$ 100.000,00 por vaga como sanidade contra erro de digitação
-- (alguém digitando centavos como se fosse reais).
-- -----------------------------------------------------------------------------

ALTER TABLE vaga DROP CONSTRAINT IF EXISTS chk_vaga_valor_positivo;
ALTER TABLE vaga ADD CONSTRAINT chk_vaga_valor_positivo
  CHECK (valor_centavos > 0 AND valor_centavos <= 10000000);


-- -----------------------------------------------------------------------------
-- 4. PERÍODO DA VAGA COERENTE
-- -----------------------------------------------------------------------------

ALTER TABLE vaga DROP CONSTRAINT IF EXISTS chk_vaga_periodo;
ALTER TABLE vaga ADD CONSTRAINT chk_vaga_periodo
  CHECK (data_fim >= data_inicio);

ALTER TABLE vaga DROP CONSTRAINT IF EXISTS chk_vaga_carga_horaria;
ALTER TABLE vaga ADD CONSTRAINT chk_vaga_carga_horaria
  CHECK (carga_horaria_horas IS NULL OR (carga_horaria_horas > 0 AND carga_horaria_horas <= 744));


-- -----------------------------------------------------------------------------
-- 5. AVALIAÇÃO
--
-- Estrelas fora de 1..5 corrompem a média e o ranking silenciosamente.
-- Ninguém avalia a si mesmo.
-- -----------------------------------------------------------------------------

ALTER TABLE avaliacao DROP CONSTRAINT IF EXISTS chk_avaliacao_estrelas;
ALTER TABLE avaliacao ADD CONSTRAINT chk_avaliacao_estrelas
  CHECK (estrelas >= 1 AND estrelas <= 5);

ALTER TABLE avaliacao DROP CONSTRAINT IF EXISTS chk_avaliacao_partes_distintas;
ALTER TABLE avaliacao ADD CONSTRAINT chk_avaliacao_partes_distintas
  CHECK (avaliador_id <> avaliado_id);


-- -----------------------------------------------------------------------------
-- 6. CNPJ E TELEFONE — formato normalizado
--
-- Guardar só dígitos evita o clássico bug de o mesmo CNPJ existir duas vezes,
-- uma com pontuação e outra sem, furando o UNIQUE.
-- Telefone em E.164 sem o "+" (ex.: 5548999998888).
-- -----------------------------------------------------------------------------

ALTER TABLE perfil_estabelecimento DROP CONSTRAINT IF EXISTS chk_cnpj_digitos;
ALTER TABLE perfil_estabelecimento ADD CONSTRAINT chk_cnpj_digitos
  CHECK (cnpj ~ '^[0-9]{14}$');

ALTER TABLE usuario DROP CONSTRAINT IF EXISTS chk_telefone_digitos;
ALTER TABLE usuario ADD CONSTRAINT chk_telefone_digitos
  CHECK (telefone IS NULL OR telefone ~ '^[0-9]{12,13}$');


-- -----------------------------------------------------------------------------
-- 7. GEOGRAFIA — coordenadas plausíveis
--
-- Geocodificação em lote erra silenciosamente e coloca um bairro de Araranguá
-- no meio do oceano. Isso trava a distância exibida antes de ela virar suporte.
-- Faixa restrita ao território brasileiro.
-- -----------------------------------------------------------------------------

ALTER TABLE bairro DROP CONSTRAINT IF EXISTS chk_bairro_coordenadas_br;
ALTER TABLE bairro ADD CONSTRAINT chk_bairro_coordenadas_br
  CHECK (latitude BETWEEN -34.0 AND 6.0 AND longitude BETWEEN -74.5 AND -33.0);


-- -----------------------------------------------------------------------------
-- 8. DISPONIBILIDADE — dia da semana válido
-- -----------------------------------------------------------------------------

ALTER TABLE disponibilidade DROP CONSTRAINT IF EXISTS chk_dia_semana;
ALTER TABLE disponibilidade ADD CONSTRAINT chk_dia_semana
  CHECK (dia_semana BETWEEN 0 AND 6);


-- -----------------------------------------------------------------------------
-- 9. RAIO DE ATUAÇÃO — valores da lista oferecida na interface
-- -----------------------------------------------------------------------------

ALTER TABLE perfil_freelancer DROP CONSTRAINT IF EXISTS chk_raio_km;
ALTER TABLE perfil_freelancer ADD CONSTRAINT chk_raio_km
  CHECK (raio_km IN (5, 10, 20, 50, 100));


-- -----------------------------------------------------------------------------
-- 10. AGREGADOS DENORMALIZADOS — nunca negativos
--
-- São mantidos por incremento. Um decremento errado em algum caminho novo
-- levaria a contagem abaixo de zero e distorceria o ranking sem erro visível.
-- -----------------------------------------------------------------------------

ALTER TABLE perfil_freelancer DROP CONSTRAINT IF EXISTS chk_freelancer_contadores;
ALTER TABLE perfil_freelancer ADD CONSTRAINT chk_freelancer_contadores
  CHECK (
    total_avaliacoes >= 0 AND
    trampos_concluidos >= 0 AND
    total_confirmacoes >= 0 AND
    total_faltas >= 0 AND
    (nota_media IS NULL OR (nota_media >= 1 AND nota_media <= 5)) AND
    (taxa_comparecimento IS NULL OR (taxa_comparecimento >= 0 AND taxa_comparecimento <= 1))
  );

ALTER TABLE perfil_estabelecimento DROP CONSTRAINT IF EXISTS chk_estabelecimento_contadores;
ALTER TABLE perfil_estabelecimento ADD CONSTRAINT chk_estabelecimento_contadores
  CHECK (
    total_avaliacoes >= 0 AND
    vagas_publicadas >= 0 AND
    total_contratacoes >= 0 AND
    (nota_media IS NULL OR (nota_media >= 1 AND nota_media <= 5))
  );

ALTER TABLE parceria DROP CONSTRAINT IF EXISTS chk_parceria_contador;
ALTER TABLE parceria ADD CONSTRAINT chk_parceria_contador
  CHECK (trampos_concluidos >= 1);


-- -----------------------------------------------------------------------------
-- 11. CASCATA — limite de ondas
--
-- Três ondas é a regra de negócio. O CHECK impede um laço acidental no worker
-- de incrementar indefinidamente.
-- -----------------------------------------------------------------------------

ALTER TABLE candidatura DROP CONSTRAINT IF EXISTS chk_onda_cascata;
ALTER TABLE candidatura ADD CONSTRAINT chk_onda_cascata
  CHECK (onda_cascata >= 0 AND onda_cascata <= 3);


-- -----------------------------------------------------------------------------
-- 12. JANELA DE RESPOSTA — coerência com o estado
--
-- Estado que espera resposta precisa ter prazo; sem isso o worker nunca
-- encontra a candidatura e ela fica presa para sempre.
-- -----------------------------------------------------------------------------

ALTER TABLE candidatura DROP CONSTRAINT IF EXISTS chk_janela_obrigatoria;
ALTER TABLE candidatura ADD CONSTRAINT chk_janela_obrigatoria
  CHECK (
    estado NOT IN ('SELECIONADO', 'PROMOCAO_PENDENTE')
    OR janela_expira_em IS NOT NULL
  );


-- -----------------------------------------------------------------------------
-- 13. ÍNDICE PARA A VARREDURA DO WORKER
--
-- O worker roda a cada minuto e faz sempre a mesma pergunta: "quais janelas
-- venceram?". Índice parcial mantém a varredura barata mesmo com a tabela
-- crescendo, porque só indexa as linhas que podem vencer.
-- -----------------------------------------------------------------------------

DROP INDEX IF EXISTS idx_candidatura_janela_pendente;
CREATE INDEX idx_candidatura_janela_pendente
  ON candidatura (janela_expira_em)
  WHERE estado IN ('SELECIONADO', 'PROMOCAO_PENDENTE');

DROP INDEX IF EXISTS idx_candidatura_contestacao_pendente;
CREATE INDEX idx_candidatura_contestacao_pendente
  ON candidatura (contestacao_expira_em)
  WHERE reputacao_aplicada_em IS NULL AND compareceu IS NOT NULL;


-- -----------------------------------------------------------------------------
-- 14. BUSCA POR TEXTO — vagas publicadas
--
-- Índice trigram para busca por título sem depender de LIKE '%...%' varrendo
-- a tabela inteira. Requer a extensão pg_trgm.
-- -----------------------------------------------------------------------------

CREATE EXTENSION IF NOT EXISTS pg_trgm;

DROP INDEX IF EXISTS idx_vaga_titulo_trgm;
CREATE INDEX idx_vaga_titulo_trgm
  ON vaga USING gin (titulo gin_trgm_ops)
  WHERE estado IN ('PUBLICADA', 'EM_SELECAO');
