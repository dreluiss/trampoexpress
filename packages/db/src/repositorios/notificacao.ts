import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export interface NotificacaoCriar {
  usuarioId: string;
  tipo: string;
  titulo: string;
  corpo: string;
  link?: string | null;
  dados?: Record<string, unknown> | null;
  enviarEmail?: boolean;
  enviarSms?: boolean;
}

export const notificacaoRepositorio = {
  async criar(tx: Tx, notificacoes: NotificacaoCriar[]) {
    if (notificacoes.length === 0) return;
    return tx.notificacao.createMany({
      data: notificacoes.map((n) => ({
        usuarioId: n.usuarioId,
        tipo: n.tipo,
        titulo: n.titulo,
        corpo: n.corpo,
        link: n.link ?? null,
        dados: (n.dados ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      })),
    });
  },

  async listarPendentesEnvio(tx: Tx, agoraOuTake: Date | number = new Date(), take = 50) {
    let agora: Date;
    if (typeof agoraOuTake === "number") {
      take = agoraOuTake;
      agora = new Date();
    } else {
      agora = agoraOuTake;
    }
    return tx.notificacao.findMany({
      where: {
        OR: [{ emailEnviadoEm: null }, { smsEnviadoEm: null }],
        criadaEm: { gte: new Date(agora.getTime() - 7 * 24 * 60 * 60 * 1000) },
      },
      take,
    });
  },

  async marcarEmailEnviado(tx: Tx, id: string, quando: Date) {
    return tx.notificacao.update({ where: { id }, data: { emailEnviadoEm: quando } });
  },

  async marcarSmsEnviado(tx: Tx, id: string, quando: Date) {
    return tx.notificacao.update({ where: { id }, data: { smsEnviadoEm: quando } });
  },

  async listarPorUsuario(tx: Tx, usuarioId: string, limite = 50) {
    return tx.notificacao.findMany({
      where: { usuarioId },
      orderBy: [{ criadaEm: "desc" }],
      take: limite,
    });
  },
};
