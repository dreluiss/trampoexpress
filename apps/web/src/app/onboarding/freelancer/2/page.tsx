"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useForm, useFieldArray } from "react-hook-form";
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { api } from "@/trpc/react";
import { freelancerEtapa2Schema, NivelExperiencia } from "@trampo/shared";
import { Loader2, ArrowLeft, ArrowRight, Plus, X, Check } from "lucide-react";

type Form = z.infer<typeof freelancerEtapa2Schema>;
type Categoria = { id: number; nome: string };

const NIVEL_LABEL: Record<NivelExperiencia, string> = {
  [NivelExperiencia.INICIANTE]: "Iniciante",
  [NivelExperiencia.INTERMEDIARIO]: "Intermediário",
  [NivelExperiencia.EXPERIENTE]: "Experiente",
};

export default function OnboardingFreelancer2() {
  const router = useRouter();
  const { status } = useSession();
  const utils = api.useUtils();

  const etapa2Mut = api.perfil.onboardingFreelancerEtapa2.useMutation({
    onSuccess: () => {
      utils.perfil.meu.invalidate();
      router.push("/onboarding/freelancer/3");
    },
  });

  const categoriasQ = api.perfil.listarCategorias.useQuery(undefined, {
    staleTime: Infinity,
  });

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<Form>({
    resolver: zodResolver(freelancerEtapa2Schema),
    defaultValues: {
      categorias: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "categorias",
  });

  const categoriasSelecionadas = watch("categorias") ?? [];
  const idsSelecionados = new Set(categoriasSelecionadas.map((c) => c.categoriaId));

  const [categoriaParaAdd, setCategoriaParaAdd] = useState<number>(0);
  const [nivelParaAdd, setNivelParaAdd] = useState<NivelExperiencia>(
    NivelExperiencia.INICIANTE
  );

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  function adicionarCategoria() {
    if (!categoriaParaAdd || idsSelecionados.has(categoriaParaAdd)) return;
    append({ categoriaId: categoriaParaAdd, nivel: nivelParaAdd });
    setCategoriaParaAdd(0);
  }

  if (status === "loading" || categoriasQ.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const categoriasDisponiveis = (categoriasQ.data ?? []).filter(
    (c: Categoria) => !idsSelecionados.has(c.id)
  );

  function onSubmit(data: Form) {
    etapa2Mut.mutate(data);
  }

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
          <div className="flex items-center gap-2 mb-4">
            <span className="h-7 w-7 rounded-full bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center">
              2
            </span>
            <span className="text-sm text-muted-foreground">de 3</span>
          </div>
          <h1 className="text-2xl font-bold">Em que você trabalha?</h1>
          <p className="text-muted-foreground">
            Selecione as categorias de serviço e seu nível de experiência em cada uma.
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Categorias de trabalho</CardTitle>
            <CardDescription>
              Você pode adicionar quantas categorias quiser. Pode alterar depois nas configurações.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-3">
                <Label>Categorias selecionadas</Label>
                {fields.length === 0 && (
                  <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Nenhuma categoria selecionada. Adicione abaixo.
                  </div>
                )}
                <div className="space-y-2">
                  {fields.map((field, index) => {
                    const categoria = (categoriasQ.data ?? []).find(
                      (c: Categoria) => c.id === field.categoriaId
                    );
                    const nivel = categoriasSelecionadas[index]?.nivel ?? NivelExperiencia.INICIANTE;
                    return (
                      <div
                        key={field.id}
                        className="flex items-center justify-between rounded-md border p-3"
                      >
                        <div className="flex items-center gap-3">
                          <Check className="h-4 w-4 text-primary" />
                          <div>
                            <div className="font-medium">{categoria?.nome ?? `ID ${field.categoriaId}`}</div>
                            <div className="flex gap-2 mt-1">
                              <Badge variant="secondary">
                                {NIVEL_LABEL[nivel]}
                              </Badge>
                              <Select
                                className="w-36 h-8 text-xs"
                                value={nivel}
                                onChange={(e) => {
                                  const arr = [...categoriasSelecionadas];
                                  const atual = arr[index]!;
                                  arr[index] = {
                                    categoriaId: atual.categoriaId,
                                    nivel: e.target.value as NivelExperiencia,
                                  };
                                  setValue("categorias", arr);
                                }}
                              >
                                {Object.values(NivelExperiencia).map((n) => (
                                  <option key={n} value={n}>
                                    {NIVEL_LABEL[n]}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                {errors.categorias && (
                  <p className="text-sm text-destructive">
                    {String(errors.categorias.message)}
                  </p>
                )}
              </div>

              <div className="rounded-lg bg-muted/50 p-4 space-y-4">
                <Label>Adicionar categoria</Label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <Select
                    value={categoriaParaAdd}
                    onChange={(e) => setCategoriaParaAdd(Number(e.target.value))}
                  >
                    <option value={0} disabled>
                      Selecione...
                    </option>
                    {categoriasDisponiveis.map((c: Categoria) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={nivelParaAdd}
                    onChange={(e) => setNivelParaAdd(e.target.value as NivelExperiencia)}
                  >
                    {Object.values(NivelExperiencia).map((n) => (
                      <option key={n} value={n}>
                        {NIVEL_LABEL[n]}
                      </option>
                    ))}
                  </Select>
                  <Button
                    type="button"
                    onClick={adicionarCategoria}
                    disabled={!categoriaParaAdd}
                    variant="secondary"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Adicionar
                  </Button>
                </div>
              </div>

              <Button
                className="w-full"
                type="submit"
                disabled={etapa2Mut.isPending || fields.length === 0}
              >
                {etapa2Mut.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Continuar
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
