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
import { Select } from "@/components/ui/select";
import { api } from "@/trpc/react";
import { estabelecimentoSchema, TipoPerfil } from "@trampo/shared";
import { Loader2, ArrowLeft } from "lucide-react";

type Form = z.infer<typeof estabelecimentoSchema>;

export default function OnboardingEstabelecimento() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const utils = api.useUtils();

  const marcarOnboardingCompletoMut =
    api.auth.marcarOnboardingCompleto.useMutation({
      onSuccess: () => router.replace("/estabelecimento"),
    });

  const onboardMut = api.perfil.onboardingEstabelecimento.useMutation({
    onSuccess: () => {
      utils.perfil.meu.invalidate();
      marcarOnboardingCompletoMut.mutate({ tipo: TipoPerfil.ESTABELECIMENTO });
    },
  });

  const municipiosQ = api.perfil.listarMunicipios.useQuery({}, {
    staleTime: Infinity,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<Form>({
    resolver: zodResolver(estabelecimentoSchema),
    defaultValues: {
      cnpj: "",
      nomeFantasia: "",
      ramo: "",
      municipioId: 0,
      bairroId: 0,
      logradouro: "",
      numero: "",
      complemento: "",
      cep: "",
      telefone: "",
    },
  });

  const municipioId = watch("municipioId");

  const bairrosQ = api.perfil.listarBairros.useQuery(
    { municipioId: municipioId || municipiosQ.data?.[0]?.id || 0 },
    { enabled: !!(municipioId || municipiosQ.data?.length) }
  );

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  useEffect(() => {
    if (municipiosQ.data?.length && !municipioId) {
      setValue("municipioId", municipiosQ.data[0]!.id);
    }
  }, [municipiosQ.data, municipioId, setValue]);

  useEffect(() => {
    if (municipioId) bairrosQ.refetch();
  }, [municipioId, bairrosQ]);

  if (status === "loading" || municipiosQ.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  function onSubmit(data: Form) {
    onboardMut.mutate(data);
  }

  const carregando = onboardMut.isPending || marcarOnboardingCompletoMut.isPending;

  return (
    <div className="container py-10">
      <div className="max-w-2xl mx-auto">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6"
        >
          <ArrowLeft className="mr-1 h-4 w-4" />
          Voltar
        </button>
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Dados do estabelecimento</h1>
          <p className="text-muted-foreground">
            Usamos o CNPJ para validar sua empresa junto à Receita Federal através da BrasilAPI.
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Cadastro da empresa</CardTitle>
            <CardDescription>
              Preencha os campos abaixo. Após o envio, consultamos automaticamente os dados da Receita.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cnpj">CNPJ (só números) *</Label>
                  <Input
                    id="cnpj"
                    placeholder="00000000000191"
                    {...register("cnpj")}
                  />
                  {errors.cnpj && (
                    <p className="text-sm text-destructive">
                      {String(errors.cnpj.message)}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telefone">Telefone com DDD *</Label>
                  <Input
                    id="telefone"
                    placeholder="554830000000"
                    {...register("telefone")}
                  />
                  {errors.telefone && (
                    <p className="text-sm text-destructive">
                      {String(errors.telefone.message)}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="nomeFantasia">Nome Fantasia *</Label>
                <Input id="nomeFantasia" {...register("nomeFantasia")} />
                {errors.nomeFantasia && (
                  <p className="text-sm text-destructive">
                    {String(errors.nomeFantasia.message)}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="ramo">Ramo de atuação (opcional)</Label>
                <Input
                  id="ramo"
                  placeholder="Ex: Restaurante, Loja de materiais..."
                  {...register("ramo")}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Município *</Label>
                  <Select
                    {...register("municipioId", {
                      setValueAs: (v) => Number(v),
                    })}
                  >
                    {municipiosQ.data?.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Bairro *</Label>
                  <Select
                    {...register("bairroId", {
                      setValueAs: (v) => Number(v),
                    })}
                  >
                    <option value={0} disabled>
                      Selecione
                    </option>
                    {bairrosQ.data?.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nome}
                      </option>
                    ))}
                  </Select>
                  {errors.bairroId && (
                    <p className="text-sm text-destructive">
                      Selecione um bairro.
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="logradouro">Logradouro *</Label>
                <Input
                  id="logradouro"
                  placeholder="Rua, Avenida, Travessa..."
                  {...register("logradouro")}
                />
                {errors.logradouro && (
                  <p className="text-sm text-destructive">
                    {String(errors.logradouro.message)}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="numero">Número *</Label>
                  <Input id="numero" {...register("numero")} />
                  {errors.numero && (
                    <p className="text-sm text-destructive">
                      {String(errors.numero.message)}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="complemento">Complemento</Label>
                  <Input id="complemento" {...register("complemento")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cep">CEP (só números) *</Label>
                  <Input
                    id="cep"
                    placeholder="88900000"
                    {...register("cep")}
                  />
                  {errors.cep && (
                    <p className="text-sm text-destructive">
                      {String(errors.cep.message)}
                    </p>
                  )}
                </div>
              </div>

              <Button
                className="w-full mt-6"
                type="submit"
                disabled={carregando}
              >
                {carregando && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Concluir cadastro
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
