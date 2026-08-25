import { procedimentoEstabelecimento, router } from "../trpc";
import { z } from "zod";
import {
  CHAVES_CONFIGURACAO,
  configuracaoRepositorio,
  freelancerRepositorio,
  core,
  EstadoCandidatura,
  PapelCandidatura,
} from "@/server/api/deps";
import { TRPCError } from "@trpc/server";

export const rankingRouter = router({
  candidatosParaVaga: procedimentoEstabelecimento
    .input(z.object({ vagaId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const vaga = await ctx.db.vaga.findUnique({
        where: { id: input.vagaId },
        include: {
          categoria: true,
          municipio: true,
          bairro: true,
        },
      });
      if (!vaga || vaga.estabelecimentoId !== ctx.estabelecimentoId) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const cfg = await configuracaoRepositorio.buscarTodas(ctx.db as any);
      const pesoCfg = {
        [CHAVES_CONFIGURACAO.RANKING_PESO_PARCERIA]: Number(cfg[CHAVES_CONFIGURACAO.RANKING_PESO_PARCERIA] ?? 30),
        [CHAVES_CONFIGURACAO.RANKING_PESO_COMPARECIMENTO]: Number(cfg[CHAVES_CONFIGURACAO.RANKING_PESO_COMPARECIMENTO] ?? 25),
        [CHAVES_CONFIGURACAO.RANKING_PESO_REPUTACAO]: Number(cfg[CHAVES_CONFIGURACAO.RANKING_PESO_REPUTACAO] ?? 20),
        [CHAVES_CONFIGURACAO.RANKING_PESO_CATEGORIA]: Number(cfg[CHAVES_CONFIGURACAO.RANKING_PESO_CATEGORIA] ?? 15),
        [CHAVES_CONFIGURACAO.RANKING_PESO_PROXIMIDADE]: Number(cfg[CHAVES_CONFIGURACAO.RANKING_PESO_PROXIMIDADE] ?? 10),
        [CHAVES_CONFIGURACAO.COLD_START_NOTA_NEUTRA]: Number(cfg[CHAVES_CONFIGURACAO.COLD_START_NOTA_NEUTRA] ?? 4.0),
        [CHAVES_CONFIGURACAO.COLD_START_CANDIDATURAS_BONUS]: Number(cfg[CHAVES_CONFIGURACAO.COLD_START_CANDIDATURAS_BONUS] ?? 5),
      };

      const compativeis = await freelancerRepositorio.listarCompativeis(ctx.db as any, {
        categoriaId: vaga.categoriaId,
        municipioId: vaga.municipioId,
        bairroId: vaga.bairroId,
      });

      const idsParceria = new Set(
        (
          await ctx.db.parceria.findMany({
            where: { estabelecimentoId: ctx.estabelecimentoId },
            select: { freelancerId: true },
          })
        ).map((p) => p.freelancerId)
      );

      const candidaturasVaga = await ctx.db.candidatura.findMany({
        where: { vagaId: input.vagaId },
        select: { freelancerId: true, estado: true, papel: true, ordemCascata: true },
      });

      const cadPorFreelancer = new Map(candidaturasVaga.map((c) => [c.freelancerId, c]));

      const entradasRanking = compativeis.map((f) => {
        const catComuns = f.categorias.filter(
          (fc) => fc.categoriaId === vaga.categoriaId
        ).length;

        const distanciaKm =
          f.bairro && vaga.bairro
            ? core.distancia.haversine(
                { latitude: f.bairro.latitude, longitude: f.bairro.longitude },
                { latitude: vaga.bairro.latitude, longitude: vaga.bairro.longitude }
              )
            : null;

        return {
          freelancerId: f.id,
          temParceria: idsParceria.has(f.id),
          taxaComparecimento: f.taxaComparecimento,
          notaMedia: f.notaMedia,
          totalAvaliacoes: f.totalAvaliacoes,
          categoriasComuns: catComuns,
          distanciaKm,
        };
      });

      const ordenados = core.ranking.ordenarCandidatos(entradasRanking, pesoCfg);

      return ordenados.map((pontuado, idx) => {
        const freelancer = compativeis.find((f) => f.id === pontuado.freelancerId)!;
        const cad = cadPorFreelancer.get(pontuado.freelancerId);
        return {
          freelancer: {
            id: freelancer.id,
            nomeExibicao: freelancer.nomeExibicao,
            fotoUrl: freelancer.fotoUrl,
            bio: freelancer.bio,
            notaMedia: freelancer.notaMedia,
            totalAvaliacoes: freelancer.totalAvaliacoes,
            taxaComparecimento: freelancer.taxaComparecimento,
            municipio: freelancer.municipio.nome,
            bairro: freelancer.bairro.nome,
            categorias: freelancer.categorias.map((c) => ({
              nome: c.categoria.nome,
              nivel: c.nivel,
            })),
          },
          pontuacao: pontuado.pontuacao,
          coldStart: pontuado.coldStart,
          detalhe: pontuado.detalhe,
          ordemRanking: idx + 1,
          distanciaKm: entradasRanking.find((e) => e.freelancerId === pontuado.freelancerId)?.distanciaKm ?? null,
          candidatura: cad
            ? {
                estado: cad.estado,
                papel: cad.papel,
                ordemCascata: cad.ordemCascata,
              }
            : null,
        };
      });
    }),
});
