import { z } from "zod";

export const avaliacaoSchema = z.object({
  vagaId: z.string().cuid(),
  estrelas: z.number().int().min(1).max(5),
  comentario: z.string().max(500).optional(),
});

export type AvaliacaoInput = z.infer<typeof avaliacaoSchema>;
