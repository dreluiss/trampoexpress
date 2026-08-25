import { z } from "zod";
import { NivelExperiencia, Turno, TipoPerfil } from "../enums";
import { VALORES_RAIO_KM } from "../constantes";

export const selecionarPerfilSchema = z.object({
  tipoAtivo: z.nativeEnum(TipoPerfil),
});

export const onboardingFreelancerEtapa1Schema = z.object({
  nomeCompleto: z.string().min(3).max(120),
  nomeExibicao: z.string().min(2).max(40),
  telefone: z.string().regex(/^[0-9]{12,13}$/, "Telefone deve ter 12 ou 13 dígitos"),
  fotoUrl: z.union([
    z.string().url("URL inválida"),
    z.string().max(0),
  ]).optional().or(z.null()),
});

export const onboardingFreelancerEtapa2Schema = z.object({
  categorias: z.array(
    z.object({
      categoriaId: z.number().int().positive(),
      nivel: z.nativeEnum(NivelExperiencia),
    })
  ).min(1, "Selecione ao menos uma categoria"),
});

export const onboardingFreelancerEtapa3Schema = z.object({
  municipioId: z.number().int().positive(),
  bairroId: z.number().int().positive(),
  raioKm: z.number().int().refine((r) => VALORES_RAIO_KM.includes(r as typeof VALORES_RAIO_KM[number])),
  disponibilidades: z.array(
    z.object({
      diaSemana: z.number().int().min(0).max(6),
      turno: z.nativeEnum(Turno),
    })
  ).min(1, "Informe ao menos uma disponibilidade"),
  municipiosAdicionais: z.array(z.number().int().positive()).optional(),
});

export const onboardingEstabelecimentoSchema = z.object({
  cnpj: z.string().regex(/^[0-9]{14}$/, "CNPJ deve ter 14 dígitos"),
  nomeFantasia: z.string().min(2).max(80),
  ramo: z.string().min(2).max(80).optional(),
  municipioId: z.number().int().positive(),
  bairroId: z.number().int().positive(),
  logradouro: z.string().min(3).max(200),
  numero: z.string().max(20),
  complemento: z.string().max(100).optional(),
  cep: z.string().regex(/^[0-9]{8}$/, "CEP deve ter 8 dígitos"),
  telefone: z.string().regex(/^[0-9]{12,13}$/, "Telefone deve ter 12 ou 13 dígitos"),
});

export type SelecionarPerfilInput = z.infer<typeof selecionarPerfilSchema>;
export type OnboardingFreelancerEtapa1Input = z.infer<typeof onboardingFreelancerEtapa1Schema>;
export type OnboardingFreelancerEtapa2Input = z.infer<typeof onboardingFreelancerEtapa2Schema>;
export type OnboardingFreelancerEtapa3Input = z.infer<typeof onboardingFreelancerEtapa3Schema>;
export type OnboardingEstabelecimentoInput = z.infer<typeof onboardingEstabelecimentoSchema>;
