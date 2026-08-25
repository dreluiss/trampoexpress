import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    TZ: z.string().default("UTC"),
    APP_URL: z.string().url().default("http://localhost:3000"),
    DATABASE_URL: z
      .string()
      .url()
      .default("postgresql://postgres:postgres@localhost:5432/trampoexpress?schema=public&pgbouncer=true"),
    DIRECT_URL: z.string().url().optional(),
    AUTH_SECRET: z.string().min(1).default("dev-secret-minimo-32caracteres-aqui-00000000"),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().default("TrampoExpress <nao-responda@dominio.com.br>"),
    SMS_PROVIDER: z.enum(["zenvia", "comtele", ""]).default(""),
    SMS_API_KEY: z.string().optional(),
    SMS_FROM: z.string().optional(),
    SMS_LIMITE_DIARIO_POR_NUMERO: z.number().int().default(5),
    R2_ACCOUNT_ID: z.string().optional(),
    R2_ACCESS_KEY_ID: z.string().optional(),
    R2_SECRET_ACCESS_KEY: z.string().optional(),
    R2_BUCKET: z.string().optional(),
    WORKER_HABILITADO: z.boolean().default(true),
    WORKER_INTERVALO_SEGUNDOS: z.number().int().default(60),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  },
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    TZ: process.env.TZ,
    APP_URL: process.env.APP_URL,
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    SMS_PROVIDER: process.env.SMS_PROVIDER ?? "",
    SMS_API_KEY: process.env.SMS_API_KEY,
    SMS_FROM: process.env.SMS_FROM,
    SMS_LIMITE_DIARIO_POR_NUMERO: Number(process.env.SMS_LIMITE_DIARIO_POR_NUMERO ?? 5),
    R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY,
    R2_BUCKET: process.env.R2_BUCKET,
    WORKER_HABILITADO: process.env.WORKER_HABILITADO !== "false",
    WORKER_INTERVALO_SEGUNDOS: Number(process.env.WORKER_INTERVALO_SEGUNDOS ?? 60),
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL ?? "http://localhost:3000",
  },
  skipValidation: process.env.SKIP_ENV_VALIDATION === "true",
});
