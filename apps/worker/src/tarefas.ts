import { prisma as db } from "@trampo/db";
import { candidaturaRepositorio, vagaRepositorio, avaliacaoRepositorio, notificacaoRepositorio, freelancerRepositorio, logRepositorio, metricaRepositorio, configuracaoRepositorio } from "@trampo/db";
import * as coreCandidatura from "@trampo/core/candidatura";
import * as coreVaga from "@trampo/core/vaga";
import * as coreCascata from "@trampo/core/cascata";
import * as coreReputacao from "@trampo/core/reputacao";
import { CHAVES_CONFIGURACAO } from "@trampo/shared/constantes";
import type { Log } from "./logger";

const LOCK_ID_WORKER = 20250801;

export async function comLockExclusivo<T>(
  log: Log,
  fn: () => Promise<T>
): Promise<T | null> {
  const tx = await db.$transaction(async (tx) => {
    const [{ pg_try_advisory_xact_lock: lock }] = (await tx.$queryRawUnsafe(
      `SELECT pg_try_advisory_xact_lock(${LOCK_ID_WORKER})`
    )) as { pg_try_advisory_xact_lock: boolean }[];
    if (!lock) {
      log.debug("outra instância do worker está rodando — pulando passagem");
      return { ok: false as const, value: null as T | null };
    }
    const value = await fn();
    return { ok: true as const, value };
  });
  return tx.value ?? null;
}

interface Contexto {
  log: Log;
  agora: Date;
}

export async function executarTarefas(ctx: Contexto) {
  const resultados: Record<string, { ok: number; erro: number }> = {};
  const tarefas = [
    ["1_expirar_janelas_suplencia", tarefaExpirarJanelas],
    ["2_julgar_contestacoes", tarefaJulgarContestacoes],
    ["3_ciclo_vaga", tarefaCicloVaga],
    ["4_agregar_reputacao", tarefaAgregarReputacao],
    ["5_fila_envio", tarefaFilaEnvio],
    ["6_liberar_avaliacoes", tarefaLiberarAvaliacoes],
  ] as const;

  for (const [nome, fn] of tarefas) {
    const log = ctx.log.child({ tarefa: nome });
    let ok = 0;
    let erro = 0;
    try {
      const r = await fn(ctx);
      ok = r.ok;
      erro = r.erro;
    } catch (e) {
      log.error({ err: e }, "tarefa falhou catastróficamente");
      erro += 1;
    }
    resultados[nome] = { ok, erro };
    log.info({ ok, erro }, "tarefa concluída");
  }

  return resultados;
}

async function tarefaExpirarJanelas({ log, agora }: Contexto) {
  let ok = 0;
  let erro = 0;
  const configuracao = await configuracaoRepositorio.buscarTodas(db);
  const janelaMinutos = Number(
    configuracao[CHAVES_CONFIGURACAO.JANELA_PROMOCAO_MINUTOS] ?? 45
  );
  const janelas = await candidaturaRepositorio.listarComJanelaVencida(
    db,
    agora,
    janelaMinutos
  );
  log.info({ total: janelas.length }, "janelas vencidas encontradas");
  for (const cid of janelas) {
    try {
      await db.$transaction(async (tx) => {
        const vagaRel = await tx.candidatura.findUniqueOrThrow({
          where: { id: cid },
          select: { vagaId: true, papel: true },
        });
        const vaga = await vagaRepositorio.buscarParaAtualizar(tx, vagaRel.vagaId);
        const candidaturasVaga = await tx.candidatura.findMany({
          where: { vagaId: vaga.id },
        });
        const decisao = coreCandidatura.expirarJanela(
          vaga,
          candidaturasVaga,
          cid,
          agora
        );
        if (!decisao.ok) {
          log.warn({ candidaturaId: cid, motivo: decisao.motivo }, "pula expiração");
          return;
        }
        for (const e of decisao.efeitosCandidatura ?? []) {
          await tx.candidatura.update({
            where: { id: e.candidaturaId },
            data: e.atualizacoes,
          });
        }
        for (const e of decisao.efeitosVaga ?? []) {
          await tx.vaga.update({ where: { id: vaga.id }, data: e });
        }
        if (decisao.transicoes?.length) {
          await logRepositorio.registrar(tx, decisao.transicoes);
        }
        await metricaRepositorio.registrar(tx, {
          evento: "suplencia_expirada",
          vagaId: vaga.id,
          metadata: { candidaturaId: cid },
          criadoEm: agora,
        });
        const cascata = coreCascata.proximaOnda(
          vaga,
          candidaturasVaga,
          agora,
          janelaMinutos
        );
        if (cascata.ok && cascata.efeitosCandidatura?.length) {
          for (const e of cascata.efeitosCandidatura) {
            await tx.candidatura.update({
              where: { id: e.candidaturaId },
              data: e.atualizacoes,
            });
          }
          if (cascata.transicoes?.length) {
            await logRepositorio.registrar(tx, cascata.transicoes);
          }
          if (cascata.efeitosVaga?.length) {
            for (const e of cascata.efeitosVaga) {
              await tx.vaga.update({ where: { id: vaga.id }, data: e });
            }
          }
        }
      });
      ok++;
    } catch (err) {
      erro++;
      log.error({ err, candidaturaId: cid }, "erro ao expirar janela");
    }
  }
  return { ok, erro };
}

async function tarefaJulgarContestacoes({ log, agora }: Contexto) {
  let ok = 0;
  let erro = 0;
  const configuracao = await configuracaoRepositorio.buscarTodas(db);
  const prazoHoras = Number(
    configuracao[CHAVES_CONFIGURACAO.CONTESTACAO_HORAS] ?? 48
  );
  const ids = await candidaturaRepositorio.listarComContestacaoEncerrada(
    db,
    agora,
    prazoHoras
  );
  log.info({ total: ids.length }, "contestações encerradas");
  for (const cid of ids) {
    try {
      await db.$transaction(async (tx) => {
        const rel = await tx.candidatura.findUniqueOrThrow({
          where: { id: cid },
          select: { vagaId: true },
        });
        const vaga = await vagaRepositorio.buscarParaAtualizar(tx, rel.vagaId);
        const candidaturas = await tx.candidatura.findMany({
          where: { vagaId: vaga.id },
        });
        const decisao = coreCandidatura.contestarFalta(
          vaga,
          candidaturas,
          cid,
          "FALTA_CONTESTADO_JULGADA_AUSENCIA",
          agora
        );
        if (!decisao.ok) return;
        for (const e of decisao.efeitosCandidatura ?? []) {
          await tx.candidatura.update({
            where: { id: e.candidaturaId },
            data: e.atualizacoes,
          });
        }
        if (decisao.transicoes?.length) {
          await logRepositorio.registrar(tx, decisao.transicoes);
        }
      });
      ok++;
    } catch (err) {
      erro++;
      log.error({ err, candidaturaId: cid }, "erro ao julgar contestação");
    }
  }
  return { ok, erro };
}

async function tarefaCicloVaga({ log, agora }: Contexto) {
  let ok = 0;
  let erro = 0;
  const ids = await db.vaga.findMany({
    where: {
      estado: { in: ["PUBLICADA", "CONFIRMADA", "EM_ANDAMENTO"] },
    },
    select: { id: true, estado: true, dataHoraInicio: true, dataHoraFim: true },
  });
  for (const v of ids) {
    try {
      await db.$transaction(async (tx) => {
        const vaga = await vagaRepositorio.buscarParaAtualizar(tx, v.id);
        const candidaturas = await tx.candidatura.findMany({
          where: { vagaId: v.id },
        });
        const avancar = coreVaga.avancarCiclo(vaga, candidaturas, agora);
        if (avancar.ok) {
          for (const e of avancar.efeitosVaga ?? []) {
            await tx.vaga.update({ where: { id: v.id }, data: e });
          }
          for (const e of avancar.efeitosCandidatura ?? []) {
            await tx.candidatura.update({
              where: { id: e.candidaturaId },
              data: e.atualizacoes,
            });
          }
          if (avancar.transicoes?.length) {
            await logRepositorio.registrar(tx, avancar.transicoes);
          }
        }
      });
      ok++;
    } catch (err) {
      erro++;
      log.error({ err, vagaId: v.id }, "erro ao avançar ciclo");
    }
  }
  return { ok, erro };
}

async function tarefaAgregarReputacao({ log, agora }: Contexto) {
  let ok = 0;
  let erro = 0;
  const freelas = await db.freelancer.findMany({
    select: { id: true, usuarioId: true, reputacaoNotaMedia: true, reputacaoTotalAvaliacoes: true },
  });
  for (const f of freelas) {
    try {
      const avaliacoes = await db.avaliacao.findMany({
        where: { freelancerId: f.id, liberadaEm: { not: null }, notaFreelancer: { not: null } },
        orderBy: { liberadaEm: "desc" },
        take: 20,
        select: { notaFreelancer: true, liberadaEm: true },
      });
      const entradas = avaliacoes
        .filter((a) => a.notaFreelancer != null && a.liberadaEm != null)
        .map((a) => ({ nota: a.notaFreelancer!, data: a.liberadaEm! }));
      const { nota, total } = coreReputacao.calcularReputacao(entradas, agora);
      const limite = coreReputacao.calcularLimiteCandidaturas(total, nota);
      await db.freelancer.update({
        where: { id: f.id },
        data: {
          reputacaoNotaMedia: nota,
          reputacaoTotalAvaliacoes: total,
          limiteCandidaturasAtivas: limite,
          reputacaoAtualizadoEm: agora,
        },
      });
      ok++;
    } catch (err) {
      erro++;
      log.error({ err, freelancerId: f.id }, "erro ao agregar reputação");
    }
  }
  return { ok, erro };
}

async function tarefaFilaEnvio({ log, agora }: Contexto) {
  let ok = 0;
  let erro = 0;
  const lista = await notificacaoRepositorio.listarPendentesEnvio(db, 50);
  log.info({ total: lista.length }, "notificações pendentes");
  for (const n of lista) {
    try {
      log.info(
        { notificacaoId: n.id, tipo: n.tipo, usuarioId: n.usuarioId },
        "envio simulado (Fase 0) / integração futura Resend/SMS"
      );
      await db.notificacao.update({
        where: { id: n.id },
        data: { emailEnviadoEm: agora, smsEnviadoEm: agora },
      });
      ok++;
    } catch (err) {
      erro++;
      log.error({ err, notificacaoId: n.id }, "erro no envio");
    }
  }
  return { ok, erro };
}

async function tarefaLiberarAvaliacoes({ log, agora }: Contexto) {
  let ok = 0;
  let erro = 0;
  const configuracao = await configuracaoRepositorio.buscarTodas(db);
  const dias = Number(
    configuracao[CHAVES_CONFIGURACAO.PRAZO_AVALIACAO_DIAS] ?? 7
  );
  const pendentes = await avaliacaoRepositorio.listarPendentesLiberacao(
    db,
    agora,
    dias
  );
  log.info({ total: pendentes.length }, "avaliações para liberar");
  for (const aid of pendentes) {
    try {
      await db.$transaction(async (tx) => {
        await avaliacaoRepositorio.liberar(tx, [aid], agora);
        await metricaRepositorio.registrar(tx, {
          evento: "avaliacao_liberada",
          metadata: { avaliacaoId: aid },
          criadoEm: agora,
        });
      });
      ok++;
    } catch (err) {
      erro++;
      log.error({ err, avaliacaoId: aid }, "erro ao liberar avaliação");
    }
  }
  return { ok, erro };
}
