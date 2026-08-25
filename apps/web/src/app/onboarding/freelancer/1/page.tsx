"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/trpc/react";
import { freelancerEtapa1Schema, TipoPerfil } from "@trampo/shared";
import { Loader2, ArrowRight } from "lucide-react";

type Form = z.infer<typeof freelancerEtapa1Schema>;

export default function OnboardingFreelancer1() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const utils = api.useUtils();

  const marcarOnboardingCompletoMut =
    api.auth.marcarOnboardingCompleto.useMutation({
      onSuccess: () => router.replace("/onboarding/freelancer/2"),
    });

  const etapa1Mut = api.perfil.onboardingFreelancerEtapa1.useMutation({
    onSuccess: () => {
      utils.perfil.meu.invalidate();
      marcarOnboardingCompletoMut.mutate({ tipo: TipoPerfil.FREELANCER });
    },
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<Form>({
    resolver: zodResolver(freelancerEtapa1Schema),
    defaultValues: {
      nomeCompleto: "",
      nomeExibicao: "",
      telefone: "",
      fotoUrl: undefined,
    },
  });

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
    if (session?.user?.name) setValue("nomeCompleto", session.user.name);
  }, [status, session, setValue, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  function onSubmit(data: Form) {
    etapa1Mut.mutate(data);
  }

  const carregando = etapa1Mut.isPending || marcarOnboardingCompletoMut.isPending;

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-muted-foreground">
              Etapa 1 de 3
            </span>
          </div>
          <CardTitle className="text-2xl">Seus dados pessoais</CardTitle>
          <CardDescription>
            Comece informando seus dados para configurarmos seu perfil de freelancer.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nomeCompleto">Nome completo *</Label>
              <Input id="nomeCompleto" {...register("nomeCompleto")} />
              {errors.nomeCompleto && (
                <p className="text-sm text-destructive">
                  {String(errors.nomeCompleto.message)}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="nomeExibicao">Nome de exibição *</Label>
              <Input
                id="nomeExibicao"
                placeholder="Como você quer aparecer nas buscas"
                {...register("nomeExibicao")}
              />
              {errors.nomeExibicao && (
                <p className="text-sm text-destructive">
                  {String(errors.nomeExibicao.message)}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="telefone">Telefone com DDD *</Label>
              <Input
                id="telefone"
                placeholder="Apenas números: 5548999998888"
                {...register("telefone")}
              />
              {errors.telefone && (
                <p className="text-sm text-destructive">
                  {String(errors.telefone.message)}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="fotoUrl">Foto de perfil (opcional)</Label>
              <Input
                id="fotoUrl"
                type="url"
                placeholder="https://..."
                {...register("fotoUrl")}
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={carregando}
            >
              {carregando && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Próxima etapa
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
