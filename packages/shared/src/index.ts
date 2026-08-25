export * from "./enums";
export * from "./tipos";
export * from "./constantes";
export * from "./schemas/vaga";
export * from "./schemas/candidatura";
export * from "./schemas/perfil";
export * from "./schemas/configuracao";
export * from "./schemas/avaliacao";

import {
  onboardingEstabelecimentoSchema,
  onboardingFreelancerEtapa1Schema,
  onboardingFreelancerEtapa2Schema,
  onboardingFreelancerEtapa3Schema,
} from "./schemas/perfil";

export const estabelecimentoSchema = onboardingEstabelecimentoSchema;
export const freelancerEtapa1Schema = onboardingFreelancerEtapa1Schema;
export const freelancerEtapa2Schema = onboardingFreelancerEtapa2Schema;
export const freelancerEtapa3Schema = onboardingFreelancerEtapa3Schema;
