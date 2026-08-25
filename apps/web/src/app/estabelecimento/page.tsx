"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { api } from "@/trpc/react";
import { EstadoVaga, Turno } from "@trampo/shared";
import { criarVagaSchema } from "@trampo/shared";
import {
  Loader2,
  LogOut,
  Building2,
  Plus,
  MapPin,
  Clock,
  DollarSign,
} from "lucide-react";
import { formatarDinheiro, formatarData, cn } from "@/lib/utils";

type Form = z.infer<typeof criarVagaSchema>;

const estadoBadge: Record<string, string> = {
  RASCUNHO: "secondary",
  PUBLICADA: "success",
  EM_SELECAO: "warning",
  CONFIRMADA: "default",
  EM_ANDAMENTO: "default",
  CONCLUIDA: "success",
  CANCELADA: "destructive",
};

const turnoLabel: Record<Turno, string> = {
  [Turno.MANHA]: "Manhã",
  [Turno.TARDE]: "Tarde",
  [Turno.NOITE]: "Noite",
  [Turno.MADRUGADA]: "Madrugada",
  [Turno.INTEGRAL]: "Integral",
};

export default function EstabelecimentoDashboard() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const utils = api.useUtils();
  const perfilQ = api.perfil.meu.useQuery(undefined, { retry: false });
  const categoriasQ = api.perfil.listarCategorias.useQuery(undefined, {
    staleTime: Infinity,
  });
  const municipiosQ = api.perfil.listarMunicipios.useQuery({}, {
    staleTime: Infinity,
  });
  const bairrosQ = api.perfil.listarBairros.useQuery(
    { municipioId: municipiosQ.data?.[0]?.id ?? 0 },
    { enabled: !!municipiosQ.data?.length }
  );
  const minhasVagasQ = api.vaga.minhas.useQuery(undefined, {
    refetchInterval: 10000,
  });
  const criar = api.vaga.criar.useMutation({
    onSuccess: () => {
      utils.vaga.minhas.invalidate();
      reset();
      setAba("minhas");
    },
  });

  const [aba, setAba] = useState<"criar" | "minhas">("minhas");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<Form>({
    resolver: zodResolver(criarVagaSchema),
    defaultValues: {
      titulo: "",
      descricao: "",
      categoriaId: 0,
      turno: Turno.MANHA,
      valorCentavos: 0,
      dataInicio: new Date(),
      dataFim: new Date(),
      cargaHorariaHoras: 4,
      municipioId: 0,
      bairroId: 0,
      logradouro: "",
      numero: "",
      complemento: "",
    },
  });

  const municipioId = watch("municipioId");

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

  if (status === "loading" || perfilQ.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (status === "unauthenticated") {
    router.replace("/login?callbackUrl=/estabelecimento");
    return null;
  }

  if (
    perfilQ.data?.tipoAtivo !== "ESTABELECIMENTO" ||
    !perfilQ.data.perfilEstabelecimento?.razaoSocial
  ) {
    router.replace("/escolher-perfil");
    return null;
  }

  const estab = perfilQ.data.perfilEstabelecimento!;

  function onSubmit(data: Form) {
    const valorConvertido = Number(data.valorCentavos);
    criar.mutate({
      ...data,
      valorCentavos: isNaN(valorConvertido) ? 0 : Math.round(valorConvertido * 100),
    });
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b sticky top-0 bg-background z-10">
        <div className="container py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">TrampoExpress</span>
            <Badge variant="outline" className="ml-2">
              {estab.nomeFantasia}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => signOut()}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 container py-8 space-y-6">
        <div className="flex gap-2">
          <Button
            variant={aba === "minhas" ? "default" : "outline"}
            onClick={() => setAba("minhas")}
          >
            Minhas vagas
          </Button>
          <Button
            variant={aba === "criar" ? "default" : "outline"}
            onClick={() => setAba("criar")}
          >
            <Plus className="h-4 w-4 mr-2" /> Criar vaga
          </Button>
        </div>

        {aba === "criar" ? (
          <Card>
            <CardHeader>
              <CardTitle>Criar nova vaga</CardTitle>
              <CardDescription>
                Preencha os dados abaixo para publicar uma vaga de trabalho avulso.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="grid md:grid-cols-2 gap-4"
              >
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="titulo">Título *</Label>
                  <Input
                    id="titulo"
                    placeholder="Ex: Atendente de lanchonete sábado"
                    {...register("titulo")}
                  />
                  {errors.titulo && (
                    <p className="text-sm text-destructive">{String(errors.titulo.message)}</p>
                  )}
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="descricao">Descrição *</Label>
                  <Textarea
                    id="descricao"
                    rows={4}
                    placeholder="Descreva as tarefas, vestimenta, experiência desejada..."
                    {...register("descricao")}
                  />
                  {errors.descricao && (
                    <p className="text-sm text-destructive">{String(errors.descricao.message)}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="categoriaId">Categoria *</Label>
                  <Select
                    id="categoriaId"
                    value={String(watch("categoriaId") || "")}
                    onChange={(e) => setValue("categoriaId", Number(e.target.value))}
                  >
                    <option value="">Selecione...</option>
                    {(categoriasQ.data ?? []).map((c: { id: number; nome: string }) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.nome}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="turno">Turno *</Label>
                  <Select
                    id="turno"
                    value={watch("turno")}
                    onChange={(e) => setValue("turno", e.target.value as Turno)}
                  >
                    {Object.values(Turno).map((t) => (
                      <option key={t} value={t}>
                        {turnoLabel[t]}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="valorCentavos">Valor (R$) *</Label>
                  <Input
                    id="valorCentavos"
                    type="number"
                    step="0.01"
                    min={0}
                    {...register("valorCentavos", { valueAsNumber: false })}
                  />
                  {errors.valorCentavos && (
                    <p className="text-sm text-destructive">
                      {String(errors.valorCentavos.message)}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cargaHorariaHoras">Carga horária (horas)</Label>
                  <Input
                    id="cargaHorariaHoras"
                    type="number"
                    min={1}
                    {...register("cargaHorariaHoras", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dataInicio">Data de início *</Label>
                  <Input id="dataInicio" type="datetime-local" {...register("dataInicio")} />
                  {errors.dataInicio && (
                    <p className="text-sm text-destructive">{String(errors.dataInicio.message)}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dataFim">Data de fim *</Label>
                  <Input id="dataFim" type="datetime-local" {...register("dataFim")} />
                  {errors.dataFim && (
                    <p className="text-sm text-destructive">{String(errors.dataFim.message)}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="municipioId">Município *</Label>
                  <Select
                    id="municipioId"
                    value={String(watch("municipioId") || "")}
                    onChange={(e) => setValue("municipioId", Number(e.target.value))}
                  >
                    <option value="">Selecione...</option>
                    {(municipiosQ.data ?? []).map((m: { id: number; nome: string }) => (
                      <option key={m.id} value={String(m.id)}>
                        {m.nome}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bairroId">Bairro *</Label>
                  <Select
                    id="bairroId"
                    value={String(watch("bairroId") || "")}
                    onChange={(e) => setValue("bairroId", Number(e.target.value))}
                  >
                    <option value="">Selecione...</option>
                    {(bairrosQ.data ?? []).map((b: { id: number; nome: string }) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.nome}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="logradouro">Logradouro</Label>
                  <Input
                    id="logradouro"
                    placeholder="Rua, avenida, rodovia..."
                    {...register("logradouro")}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="numero">Número</Label>
                  <Input id="numero" placeholder="S/N" {...register("numero")} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="complemento">Complemento</Label>
                  <Input
                    id="complemento"
                    placeholder="Bloco, apartamento, referência..."
                    {...register("complemento")}
                  />
                </div>

                <div className="md:col-span-2 flex gap-2 justify-end pt-4 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => reset()}
                  >
                    Limpar
                  </Button>
                  <Button type="submit" disabled={criar.isPending}>
                    {criar.isPending && (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    )}
                    Publicar vaga
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {minhasVagasQ.isLoading && (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            )}

            {!minhasVagasQ.isLoading && (!minhasVagasQ.data || minhasVagasQ.data.length === 0) && (
              <Card>
                <CardContent className="py-16 text-center text-muted-foreground">
                  <Building2 className="h-12 w-12 mx-auto mb-4 opacity-30" />
                  <p className="mb-4">Você ainda não publicou nenhuma vaga.</p>
                  <Button onClick={() => setAba("criar")}>
                    <Plus className="h-4 w-4 mr-2" /> Criar primeira vaga
                  </Button>
                </CardContent>
              </Card>
            )}

            {minhasVagasQ.data?.map((v: any) => (
              <Card key={v.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <CardTitle className="text-xl">{v.titulo}</CardTitle>
                      <CardDescription>
                        <MapPin className="h-4 w-4 inline mr-1" />
                        {v.bairro?.nome || "-"}, {v.municipio?.nome || "-"}
                        <span className="mx-2">·</span>
                        <Clock className="h-4 w-4 inline mr-1" />
                        {formatarData(v.dataInicio)}
                      </CardDescription>
                    </div>
                    <Badge className={cn(
                      estadoBadge[v.estado as EstadoVaga] || "secondary",
                      "capitalize whitespace-nowrap"
                    )}>
                      {v.estado}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <span className="font-semibold text-lg">
                      {formatarDinheiro(Number(v.valorCentavos))}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Turno: </span>
                    <span>{turnoLabel[v.turno as Turno] || v.turno}</span>
                  </div>
                  {v.cargaHorariaHoras != null && (
                    <div>
                      <span className="text-muted-foreground">Carga horária: </span>
                      <span>{v.cargaHorariaHoras}h</span>
                    </div>
                  )}
                  <div>
                    <span className="text-muted-foreground">Categoria: </span>
                    <span>{v.categoria?.nome || "-"}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
