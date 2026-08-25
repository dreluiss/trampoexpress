"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { api } from "@/trpc/react";
import { EstadoVaga, Turno, NivelExperiencia } from "@trampo/shared";
import {
  Loader2,
  MapPin,
  Clock,
  DollarSign,
  LogOut,
  Briefcase,
  ChevronRight,
  Star,
  Navigation,
  Target,
} from "lucide-react";
import { formatarDinheiro, formatarData } from "@/lib/utils";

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

const nivelLabel: Record<NivelExperiencia, string> = {
  [NivelExperiencia.INICIANTE]: "Iniciante",
  [NivelExperiencia.INTERMEDIARIO]: "Intermediário",
  [NivelExperiencia.EXPERIENTE]: "Experiente",
};

export default function FreelancerDashboard() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const perfilQ = api.perfil.meu.useQuery(undefined, {
    retry: false,
  });
  const vagasQ = api.vaga.listarPublicas.useQuery({
    pagina: 1,
    porPagina: 20,
  });

  if (status === "loading" || perfilQ.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (status === "unauthenticated") {
    router.replace("/login?callbackUrl=/freelancer");
    return null;
  }

  if (
    perfilQ.data?.tipoAtivo !== "FREELANCER" ||
    !perfilQ.data.perfilFreelancer?.nomeCompleto
  ) {
    router.replace("/escolher-perfil");
    return null;
  }

  const perfil = perfilQ.data;
  const freelancer = perfil.perfilFreelancer!;
  const notaMedia = freelancer.notaMedia ?? 4.0;
  const totalAvaliacoes = freelancer.totalAvaliacoes ?? 0;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b sticky top-0 bg-background z-10">
        <div className="container py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">TrampoExpress</span>
            <Badge variant="outline" className="ml-2">
              Freelancer
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground hidden sm:inline">
              {freelancer.nomeCompleto}
            </span>
            <Button variant="ghost" size="sm" onClick={() => signOut()}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 container py-8 space-y-8">
        <section className="grid md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1">
                <Star className="h-4 w-4" />
                Reputação
              </CardDescription>
              <CardTitle className="text-2xl">
                {notaMedia.toFixed(1)}
                <span className="text-sm font-normal text-muted-foreground ml-1">
                  / 5.0
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {totalAvaliacoes} avaliações
              {totalAvaliacoes < 3 && (
                <Badge variant="secondary" className="ml-2">
                  Cold start
                </Badge>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1">
                <Navigation className="h-4 w-4" />
                Raio de deslocamento
              </CardDescription>
              <CardTitle className="text-2xl">
                {freelancer.raioKm ?? 15}
                <span className="text-sm font-normal text-muted-foreground ml-1">
                  km
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 inline mr-1" />
              {freelancer.bairro?.nome || "-"}, {freelancer.municipio?.nome || "-"}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1">
                <Target className="h-4 w-4" />
                Limite de candidaturas
              </CardDescription>
              <CardTitle className="text-2xl">
                {freelancer.limiteCandidaturas ?? 3}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Aumenta com boa reputação
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1">
                <Briefcase className="h-4 w-4" />
                Categorias
              </CardDescription>
              <CardTitle className="text-2xl">
                {freelancer.categorias?.length ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {freelancer.categorias?.length
                ? freelancer.categorias
                    .slice(0, 3)
                    .map((c: any) => c?.categoria?.nome || "")
                    .filter(Boolean)
                    .join(", ") +
                  (freelancer.categorias.length > 3 ? "..." : "")
                : "Nenhuma cadastrada"}
            </CardContent>
          </Card>
        </section>

        {freelancer.categorias && freelancer.categorias.length > 0 && (
          <section>
            <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Target className="h-5 w-5 text-muted-foreground" />
              Suas categorias
            </h2>
            <div className="flex flex-wrap gap-2">
              {freelancer.categorias.map((c: any) => (
                <Badge key={c.categoriaId} variant="outline">
                  {c.categoria?.nome || "Categoria"}
                  <span className="ml-1 text-muted-foreground">
                    ({nivelLabel[c.nivel as NivelExperiencia] || c.nivel})
                  </span>
                </Badge>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-muted-foreground" />
              Vagas disponíveis em Araranguá
            </h2>
            <Link href="#" className="text-sm text-primary hover:underline hidden sm:flex items-center gap-1">
              Ver todas <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          {vagasQ.isLoading && (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          )}

          {!vagasQ.isLoading && (!vagasQ.data || !vagasQ.data.itens || vagasQ.data.itens.length === 0) && (
            <Card>
              <CardContent className="py-16 text-center text-muted-foreground">
                <Briefcase className="h-12 w-12 mx-auto mb-4 opacity-30" />
                <p>Ainda não há vagas publicadas na sua região.</p>
                <p className="text-sm mt-1">Volte em breve ou ajuste seu raio de deslocamento.</p>
              </CardContent>
            </Card>
          )}

          {vagasQ.data?.itens?.map((v: any) => (
            <Card key={v.id} className="hover:border-primary/50 transition-colors">
              <CardHeader>
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="space-y-1 flex-1">
                    <CardTitle className="text-xl flex items-center gap-2 flex-wrap">
                      {v.titulo}
                      <Badge className={
                        "capitalize whitespace-nowrap " +
                        (estadoBadge[v.estado as EstadoVaga] || "bg-secondary")
                      }>
                        {v.estado}
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      <MapPin className="h-4 w-4 inline mr-1" />
                      {v.bairro?.nome || "-"}, {v.municipio?.nome || "-"}
                      <span className="mx-2">·</span>
                      <Clock className="h-4 w-4 inline mr-1" />
                      {formatarData(v.dataInicio)}
                    </CardDescription>
                  </div>
                  <Button size="sm">
                    Candidatar-me
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {v.descricao}
                </p>
                <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <span className="font-semibold text-base">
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
                  <div>
                    <span className="text-muted-foreground">Publicado por: </span>
                    <span>
                      {v.estabelecimento?.nomeFantasia || v.estabelecimento?.razaoSocial || "Estabelecimento"}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
