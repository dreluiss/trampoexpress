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
import {
  freelancerEtapa3Schema,
  TipoPerfil,
  Turno,
  VALORES_RAIO_KM,
  DIAS_SEMANA,
} from "@trampo/shared";
import { Loader2, ArrowLeft, Check, X } from "lucide-react";

type Form = z.infer<typeof freelancerEtapa3Schema>;

const DIA_LABEL: Record<number, string> = {
  0: "Domingo",
  1: "Segunda",
  2: "Terça",
  3: "Quarta",
  4: "Quinta",
  5: "Sexta",
  6: "Sábado",
};

const TURNO_LABEL: Record<Turno, string> = {
  [Turno.MANHA]: "Manhã",
  [Turno.TARDE]: "Tarde",
  [Turno.NOITE]: "Noite",
  [Turno.MADRUGADA]: "Madrugada",
  [Turno.INTEGRAL]: "Integral",
};

export default function OnboardingFreelancer3() {
  const router = useRouter();
  const { status } = useSession();
  const utils = api.useUtils();

  const marcarOnboardingCompletoMut =
    api.auth.marcarOnboardingCompleto.useMutation({
      onSuccess: () => router.replace("/freelancer"),
    });

  const etapa3Mut = api.perfil.onboardingFreelancerEtapa3.useMutation({
    onSuccess: () => {
      utils.perfil.meu.invalidate();
      marcarOnboardingCompletoMut.mutate({ tipo: TipoPerfil.FREELANCER });
    },
  });

  const municipiosQ = api.perfil.listarMunicipios.useQuery({}, {
    staleTime: Infinity,
  });

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<Form>({
    resolver: zodResolver(freelancerEtapa3Schema),
    defaultValues: {
      municipioId: 0,
      bairroId: 0,
      raioKm: VALORES_RAIO_KM[0],
      disponibilidades: [],
      municipiosAdicionais: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "disponibilidades",
  });

  const municipioId = watch("municipioId");
  const disponibilidades = watch("disponibilidades") ?? [];

  const [municipioAdd, setMunicipioAdd] = useState<number>(0);
  const municipiosAdicionais = watch("municipiosAdicionais") ?? [];
  const idsMunAdd = new Set(municipiosAdicionais);

  const [diaAdd, setDiaAdd] = useState<number>(1);
  const [turnoAdd, setTurnoAdd] = useState<Turno>(Turno.MANHA);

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

  function temDisponibilidade(dia: number, turno: Turno) {
    return disponibilidades.some(
      (d) => d.diaSemana === dia && d.turno === turno
    );
  }

  function toggleDisponibilidade(dia: number, turno: Turno) {
    const idx = disponibilidades.findIndex(
      (d) => d.diaSemana === dia && d.turno === turno
    );
    if (idx >= 0) {
      remove(idx);
    } else {
      append({ diaSemana: dia, turno });
    }
  }

  function adicionarMunicipio() {
    if (!municipioAdd || idsMunAdd.has(municipioAdd) || municipioAdd === municipioId) return;
    setValue("municipiosAdicionais", [...municipiosAdicionais, municipioAdd]);
    setMunicipioAdd(0);
  }

  function removerMunicipio(id: number) {
    setValue(
      "municipiosAdicionais",
      municipiosAdicionais.filter((m) => m !== id)
    );
  }

  if (status === "loading" || municipiosQ.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  function onSubmit(data: Form) {
    etapa3Mut.mutate(data);
  }

  const carregando = etapa3Mut.isPending || marcarOnboardingCompletoMut.isPending;
  const turnosList: Turno[] = [Turno.MANHA, Turno.TARDE, Turno.NOITE, Turno.MADRUGADA, Turno.INTEGRAL];

  return (
    <div className="container py-10">
      <div className="max-w-3xl mx-auto">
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
              3
            </span>
            <span className="text-sm text-muted-foreground">de 3</span>
          </div>
          <h1 className="text-2xl font-bold">Onde e quando você trabalha?</h1>
          <p className="text-muted-foreground">
            Defina sua localização, raio de deslocamento e disponibilidade de horários.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Localização principal</CardTitle>
              <CardDescription>
                Município e bairro onde você mora. Usamos para calcular proximidade.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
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
                      {String(errors.bairroId.message)}
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Raio máximo de deslocamento *</Label>
                <Select
                  {...register("raioKm", {
                    setValueAs: (v) => Number(v),
                  })}
                >
                  {VALORES_RAIO_KM.map((km) => (
                    <option key={km} value={km}>
                      Até {km} km
                    </option>
                  ))}
                </Select>
                {errors.raioKm && (
                  <p className="text-sm text-destructive">
                    {String(errors.raioKm.message)}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Municípios adicionais (opcional)</CardTitle>
              <CardDescription>
                Outros municípios onde você também aceita trabalhos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {municipiosAdicionais.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {municipiosAdicionais.map((id) => {
                    const m = municipiosQ.data?.find((x) => x.id === id);
                    return (
                      <Badge key={id} variant="secondary" className="gap-2">
                        {m?.nome ?? `ID ${id}`}
                        <button type="button" onClick={() => removerMunicipio(id)}>
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <Select
                    value={municipioAdd}
                    onChange={(e) => setMunicipioAdd(Number(e.target.value))}
                  >
                    <option value={0} disabled>
                      Selecione um município...
                    </option>
                    {municipiosQ.data
                      ?.filter((m) => m.id !== municipioId && !idsMunAdd.has(m.id))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nome}
                        </option>
                      ))}
                  </Select>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={adicionarMunicipio}
                  disabled={!municipioAdd}
                >
                  Adicionar
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Disponibilidade de horários *</CardTitle>
              <CardDescription>
                Clique para marcar os dias e turnos em que você está disponível.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className="p-2 text-left text-sm font-medium text-muted-foreground w-24">
                        Dia
                      </th>
                      {turnosList.map((t) => (
                        <th key={t} className="p-2 text-center text-sm font-medium text-muted-foreground">
                          {TURNO_LABEL[t]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DIAS_SEMANA.map((dia) => (
                      <tr key={dia} className="border-t">
                        <td className="p-2 text-sm font-medium">{DIA_LABEL[dia]}</td>
                        {turnosList.map((turno) => {
                          const ativo = temDisponibilidade(dia, turno);
                          return (
                            <td key={turno} className="p-2 text-center">
                              <button
                                type="button"
                                onClick={() => toggleDisponibilidade(dia, turno)}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                                  ativo
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-input hover:border-muted-foreground/50"
                                }`}
                              >
                                {ativo && <Check className="h-4 w-4" />}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {errors.disponibilidades && (
                <p className="text-sm text-destructive">
                  {String(errors.disponibilidades.message)}
                </p>
              )}
              <div className="text-xs text-muted-foreground">
                Total selecionado: {disponibilidades.length} combinação(ões) dia/turno
              </div>
            </CardContent>
          </Card>

          <Button
            className="w-full"
            type="submit"
            disabled={carregando || disponibilidades.length === 0}
          >
            {carregando && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Concluir e começar
          </Button>
        </form>
      </div>
    </div>
  );
}
