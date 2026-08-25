"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Chrome, ArrowLeft } from "lucide-react";
import { signIn } from "next-auth/react";
import { Suspense } from "react";

function LoginForm() {
  const searchParams = useSearchParams();
  const perfil = searchParams.get("perfil") as "freelancer" | "estabelecimento" | null;
  const callbackUrl = searchParams.get("callbackUrl") ?? (
    perfil ? `/escolher-perfil?perfil=${perfil}` : "/escolher-perfil"
  );

  return (
    <div className="container py-16 flex items-center justify-center min-h-[80vh]">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Entrar no TrampoExpress</CardTitle>
          <CardDescription>
            {perfil === "freelancer" && "Entre para encontrar trampos de curta duração."}
            {perfil === "estabelecimento" && "Entre para publicar vagas rapidamente."}
            {!perfil && "Escolha um perfil após o login para começar."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            className="w-full h-11"
            onClick={() => signIn("google", { callbackUrl })}
          >
            <Chrome className="mr-2 h-5 w-5" />
            Continuar com Google
          </Button>
          <div className="text-center text-sm text-muted-foreground pt-2">
            <Link href="/" className="inline-flex items-center hover:underline">
              <ArrowLeft className="mr-1 h-4 w-4" />
              Voltar para o início
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <LoginForm />
    </Suspense>
  );
}
