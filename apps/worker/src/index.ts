import "dotenv/config";
import { logger } from "./logger";
import { comLockExclusivo, executarTarefas } from "./tarefas";

const INTERVALO_MS = Number(process.env.WORKER_INTERVALO_MS ?? 60_000);

async function umaPassagem() {
  const agora = new Date();
  const log = logger.child({
    passagem: agora.toISOString(),
  });
  log.info("iniciando passagem do worker");
  try {
    const res = await comLockExclusivo(log, () =>
      executarTarefas({ log, agora })
    );
    if (res === null) {
      log.debug("sem lock — outra passagem em progresso");
      return;
    }
    log.info({ resultados: res }, "passagem concluída com sucesso");
  } catch (e) {
    log.error({ err: e }, "falha geral na passagem");
  }
}

async function main() {
  logger.info(
    { intervaloMs: INTERVALO_MS },
    "worker TrampoExpress iniciado"
  );
  if (process.env.WORKER_RODAR_UMA_VEZ === "1") {
    await umaPassagem();
    logger.info("WORKER_RODAR_UMA_VEZ=1 — saindo");
    process.exit(0);
  }
  await umaPassagem();
  setInterval(umaPassagem, INTERVALO_MS).unref();
}

main().catch((e) => {
  logger.error({ err: e }, "worker abortou");
  process.exit(1);
});
