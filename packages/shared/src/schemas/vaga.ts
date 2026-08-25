import { z } from "zod";
import { Turno } from "../enums";
import { VALOR_MAXIMO_VAGA_CENTAVOS, VALOR_MINIMO_VAGA_CENTAVOS, CARGA_HORARIA_MAX_HORAS } from "../constantes";

export const criarVagaSchema = z.object({
  titulo: z.string().min(5).max(120),
  descricao: z.string().min(20).max(2000),
  categoriaId: z.number().int().positive(),
  valorCentavos: z
    .number()
    .int()
    .min(VALOR_MINIMO_VAGA_CENTAVOS)
    .max(VALOR_MAXIMO_VAGA_CENTAVOS),
  turno: z.nativeEnum(Turno),
  dataInicio: z.coerce.date(),
  dataFim: z.coerce.date(),
  cargaHorariaHoras: z.number().int().positive().max(CARGA_HORARIA_MAX_HORAS).optional(),
  municipioId: z.number().int().positive(),
  bairroId: z.number().int().positive(),
  logradouro: z.string().max(200).optional(),
  numero: z.string().max(20).optional(),
  complemento: z.string().max(100).optional(),
});

export const editarVagaSchema = criarVagaSchema.partial();

export const listarVagasSchema = z.object({
  categoriaId: z.number().int().positive().optional(),
  municipioId: z.number().int().positive().optional(),
  turno: z.nativeEnum(Turno).optional(),
  valorMinCentavos: z.number().int().nonnegative().optional(),
  valorMaxCentavos: z.number().int().nonnegative().optional(),
  dataInicio: z.coerce.date().optional(),
  pagina: z.number().int().positive().default(1),
  porPagina: z.number().int().positive().max(50).default(20),
});

export type CriarVagaInput = z.infer<typeof criarVagaSchema>;
export type EditarVagaInput = z.infer<typeof editarVagaSchema>;
export type ListarVagasInput = z.infer<typeof listarVagasSchema>;
