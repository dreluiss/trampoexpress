import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

interface MetricaParamsV1 {
  vagaId?: string;
  candidaturaId?: string;
  usuarioId?: string;
  estabelecimentoId?: string;
  freelancerId?: string;
  dados?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  criadoEm?: Date;
}

interface MetricaParamsV2 extends MetricaParamsV1 {
  evento?: string;
  tipo?: string;
}

export const metricaRepositorio = {
  async registrar(
    tx: Tx,
    eventoOuParams: string | MetricaParamsV2,
    paramsLegado?: MetricaParamsV1
  ) {
    let tipo: string;
    let params: MetricaParamsV1;
    if (typeof eventoOuParams && typeof eventoOuParams === "object") {
      tipo = eventoOuParams.tipo ?? eventoOuParams.evento ?? "";
      params = eventoOuParams;
    } else {
      tipo = eventoOuParams as string;
      params = paramsLegado ?? {};
    }
    const { vagaId, candidaturaId, usuarioId, criadoEm, dados, metadata, ...camposExtras } = params;
    const dadosBrutos = (dados ?? metadata) as Record<string, unknown> | null | undefined;
    const dadosComExtras: Record<string, unknown> = {};
    if (camposExtras && Object.keys(camposExtras).length > 0) {
      Object.assign(dadosComExtras, camposExtras);
    }
    if (dadosBrutos && typeof dadosBrutos === "object") {
      Object.assign(dadosComExtras, dadosBrutos);
    }
    const dadosFinais = (Object.keys(dadosComExtras).length > 0 ? dadosComExtras : Prisma.JsonNull) as Prisma.InputJsonValue;
    return tx.eventoMetrica.create({
      data: {
        tipo,
        vagaId: vagaId ?? null,
        candidaturaId: candidaturaId ?? null,
        usuarioId: usuarioId ?? null,
        dados: dadosFinais,
        criadoEm: criadoEm ?? new Date(),
      },
    });
  },
};
