import { z } from "zod";
import { OrigemCandidatura, PapelCandidatura } from "../enums";

export const interesseSchema = z.object({
  vagaId: z.string().cuid(),
});

export const conviteSchema = z.object({
  vagaId: z.string().cuid(),
  freelancerId: z.string().cuid(),
});

export const selecionarCandidatoSchema = z.object({
  vagaId: z.string().cuid(),
  freelancerId: z.string().cuid(),
  papel: z.nativeEnum(PapelCandidatura).refine(
    (p) => p === PapelCandidatura.TITULAR || p === PapelCandidatura.SUPLENTE,
    { message: "papel deve ser TITULAR ou SUPLENTE" }
  ),
});

export const confirmarTermosSchema = z.object({
  vagaId: z.string().cuid(),
});

export const recusarSelecaoSchema = z.object({
  vagaId: z.string().cuid(),
});

export const registrarComparecimentoSchema = z.object({
  candidaturaId: z.string().cuid(),
  compareceu: z.boolean(),
});

export const contestarFaltaSchema = z.object({
  candidaturaId: z.string().cuid(),
  motivo: z.string().min(10).max(1000),
});

export const cancelarCandidaturaSchema = z.object({
  candidaturaId: z.string().cuid(),
});

export type InteresseInput = z.infer<typeof interesseSchema>;
export type ConviteInput = z.infer<typeof conviteSchema>;
export type SelecionarCandidatoInput = z.infer<typeof selecionarCandidatoSchema>;
export type ConfirmarTermosInput = z.infer<typeof confirmarTermosSchema>;
export type RecusarSelecaoInput = z.infer<typeof recusarSelecaoSchema>;
export type RegistrarComparecimentoInput = z.infer<typeof registrarComparecimentoSchema>;
export type ContestarFaltaInput = z.infer<typeof contestarFaltaSchema>;
export type CancelarCandidaturaInput = z.infer<typeof cancelarCandidaturaSchema>;

export type OrigemCandidaturaValue = `${OrigemCandidatura}`;
