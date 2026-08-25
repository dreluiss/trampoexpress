"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { api } from "@/trpc/react";
import { TipoPerfil } from "@trampo/shared";
import { UserCheck, Briefcase, Loader2 } from "lucide-react";
import { Suspense } from "react";

function EscolherPerfilInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const perfilParam = searchParams.get("perfil") as TipoPerfil | null;
  const { data: session, status } = useSession();
  const utils = api.useUtils();
  const selecionar = api.perfil.selecionarPerfil.useMutation();
  const perfilQ = api.perfil.meu.useQuery(undefined, {
    retry: false,
    enabled: status === "authenticated",
  });

  const [carregando, setCarregando] = useState<TipoPerfil | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?callbackUrl=/escolher-perfil");
    }
  }, [status, router]);

  if (status === "loading" || perfilQ.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const handleSelecionar = async (tipo: TipoPerfil) => {
    setCarregando(tipo);
    try {
      await selecionar.mutateAsync({ tipoAtivo: tipo });
      const meuPerfil = await utils.perfil.meu.fetch();
      if (tipo === TipoPerfil.FREELANCER) {
        if (!meuPerfil?.perfilFreelancer?.nomeCompleto) {
          router.replace("/onboarding/freelancer/1");
        } else {
          router.replace("/freelancer");
        }
      } else {
        if (!meuPerfil?.perfilEstabelecimento?.nomeFantasia) {
          router.replace("/onboarding/estabelecimento");
        } else {
          router.replace("/estabelecimento");
        }
      }
    } catch (err) {
      setCarregando(null);
      console.error(err);
    }
  };

  return (
    <div className="container py-16">
      <div className="max-w-3xl mx-auto space-y-8 text-center">
        <div>
          <h1 className="text-3xl font-bold mb-2">Escolha seu perfil</h1>
          <p className="text-muted-foreground">
            Você pode alternar depois, mas começamos com um tipo principal.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 pt-4">
          <Card
            className={`hover:border-primary transition-colors cursor-pointer ${
              carregando === TipoPerfil.FREELANCER
                ? "border-primary ring-2 ring-primary/20"
                : ""
            }`}
            onClick={() =>
              !carregando && handleSelecionar(TipoPerfil.FREELANCER)
            }
          >
            <CardHeader>
              <UserCheck className="h-10 w-10 text-primary mx-auto mb-2" />
              <CardTitle>Sou freelancer</CardTitle>
              <CardDescription>
                Quero encontrar trampos de curta duração e ser avaliado por
                reputação.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                className="w-full"
                disabled={!!carregando}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelecionar(TipoPerfil.FREELANCER);
                }}
              >
                {carregando === TipoPerfil.FREELANCER && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {carregando === TipoPerfil.FREELANCER
                  ? "Entrando..."
                  : "Continuar como freelancer"}
              </Button>
            </CardContent>
          </Card>

          <Card
            className={`hover:border-primary transition-colors cursor-pointer ${
              carregando === TipoPerfil.ESTABELECIMENTO
                ? "border-primary ring-2 ring-primary/20"
                : ""
            }`}
            onClick={() =>
              !carregando && handleSelecionar(TipoPerfil.ESTABELECIMENTO)
            }
          >
            <CardHeader>
              <Briefcase className="h-10 w-10 text-primary mx-auto mb-2" />
              <CardTitle>Sou estabelecimento</CardTitle>
              <CardDescription>
                Quero publicar vagas, selecionar profissionais e contar com
                suplência automática.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                className="w-full"
                variant="secondary"
                disabled={!!carregando}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelecionar(TipoPerfil.ESTABELECIMENTO);
                }}
              >
                {carregando === TipoPerfil.ESTABELECIMENTO && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {carregando === TipoPerfil.ESTABELECIMENTO
                  ? "Entrando..."
                  : "Continuar como estabelecimento"}
              </Button>
            </CardContent>
          </Card>
        </div>

        {perfilParam && (
          <p className="text-sm text-muted-foreground pt-4">
            Dica: você escolheu previamente {perfilParam === TipoPerfil.FREELANCER ? "freelancer" : "estabelecimento"}.
          </p>
        )}
      </div>
    </div>
  );
}

export default function EscolherPerfilPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <EscolherPerfilInner />
    </Suspense>
  );
}
