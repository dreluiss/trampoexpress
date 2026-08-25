"use client";

import { useEffect, useRef, useState } from "react";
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
import { Loader2, ArrowRight, Upload, X } from "lucide-react";

type Form = z.infer<typeof freelancerEtapa1Schema>;

export default function OnboardingFreelancer1() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const utils = api.useUtils();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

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
    watch,
  } = useForm<Form>({
    resolver: zodResolver(freelancerEtapa1Schema),
    defaultValues: {
      nomeCompleto: "",
      nomeExibicao: "",
      telefone: "",
      fotoUrl: "",
    },
  });

  const fotoUrlValor = watch("fotoUrl");

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
    if (session?.user?.name) setValue("nomeCompleto", session.user.name);
  }, [status, session, setValue, router]);

  useEffect(() => {
    if (fotoUrlValor && fotoUrlValor.startsWith("data:image")) {
      setPreviewUrl(fotoUrlValor);
    } else if (fotoUrlValor) {
      setPreviewUrl(fotoUrlValor);
    } else {
      setPreviewUrl(null);
    }
  }, [fotoUrlValor]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  function onSubmit(data: Form) {
    const payload: Form = { ...data };
    if (payload.fotoUrl === "" || !payload.fotoUrl) {
      (payload as any).fotoUrl = null;
    }
    etapa1Mut.mutate(payload);
  }

  function handleArquivoSelecionado(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    if (!arquivo.type.startsWith("image/")) {
      alert("Selecione um arquivo de imagem válido.");
      return;
    }
    if (arquivo.size > 2 * 1024 * 1024) {
      alert("A imagem deve ter no máximo 2MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      setValue("fotoUrl", dataUrl, { shouldValidate: true, shouldDirty: true });
    };
    reader.readAsDataURL(arquivo);
  }

  function limparFoto() {
    setValue("fotoUrl", "", { shouldValidate: true, shouldDirty: true });
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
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
              <Label>Foto de perfil (opcional)</Label>

              {previewUrl ? (
                <div className="relative w-28 h-28 mx-auto">
                  <img
                    src={previewUrl}
                    alt="Preview foto"
                    className="w-28 h-28 rounded-full object-cover border-2 border-muted"
                  />
                  <button
                    type="button"
                    onClick={limparFoto}
                    className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 shadow-sm hover:bg-destructive/90"
                    aria-label="Remover foto"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="border-2 border-dashed border-muted rounded-lg p-4 flex flex-col gap-3 bg-muted/30">
                  <div>
                    <input
                      ref={fileInputRef}
                      id="fotoArquivo"
                      type="file"
                      accept="image/*"
                      onChange={handleArquivoSelecionado}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full gap-2"
                    >
                      <Upload className="h-4 w-4" />
                      Escolher foto do computador
                    </Button>
                    <p className="text-xs text-muted-foreground mt-2">
                      JPG, PNG ou WebM • até 2MB
                    </p>
                  </div>

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">
                        ou cole uma URL
                      </span>
                    </div>
                  </div>

                  <div>
                    <Input
                      id="fotoUrl"
                      type="url"
                      placeholder="https://exemplo.com/minha-foto.jpg"
                      {...register("fotoUrl")}
                    />
                  </div>
                </div>
              )}

              {errors.fotoUrl && (
                <p className="text-sm text-destructive">
                  {String(errors.fotoUrl.message)}
                </p>
              )}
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
