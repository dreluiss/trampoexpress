import { z } from "zod";
import { CHAVES_CONFIGURACAO } from "../constantes";

const valoresChaveConfig = Object.values(CHAVES_CONFIGURACAO) as readonly string[];

export const configuracaoSchema = z.object({
  chave: z.string().refine((c) => valoresChaveConfig.includes(c), {
    message: "Chave de configuração inválida",
  }),
  valor: z.string().min(1),
});

export type ConfiguracaoInput = z.infer<typeof configuracaoSchema>;
