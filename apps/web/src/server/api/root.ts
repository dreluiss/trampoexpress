import { router } from "./trpc";
import { vagaRouter } from "./routers/vaga";
import { candidaturaRouter } from "./routers/candidatura";
import { perfilRouter } from "./routers/perfil";
import { authRouter } from "./routers/auth";
import { rankingRouter } from "./routers/ranking";

export const appRouter = router({
  vaga: vagaRouter,
  candidatura: candidaturaRouter,
  perfil: perfilRouter,
  auth: authRouter,
  ranking: rankingRouter,
});

export type AppRouter = typeof appRouter;
