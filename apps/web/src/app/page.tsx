import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Briefcase, UserCheck, MapPin, Star, Zap, Shield } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b">
        <div className="container py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">TrampoExpress</span>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Entrar</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/login">Criar conta</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="container py-16 md:py-24">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <Badge variant="secondary">Piloto em Araranguá/SC</Badge>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
              Encontre ou ofereça trampos de curta duração
            </h1>
            <p className="text-lg text-muted-foreground">
              Marketplace rápido e justo para trabalho avulso. Freelancers
              recebem no mesmo dia, estabelecimentos contam com suplência
              automática e ranking por reputação.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
              <Button asChild size="lg">
                <Link href="/login?perfil=freelancer">
                  <UserCheck className="mr-2 h-5 w-5" />
                  Sou freelancer
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/login?perfil=estabelecimento">
                  <Briefcase className="mr-2 h-5 w-5" />
                  Sou estabelecimento
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="bg-muted/50 border-y">
          <div className="container py-16">
            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <MapPin className="h-8 w-8 text-primary mb-2" />
                  <CardTitle>Regional</CardTitle>
                  <CardDescription>
                    Começamos na região de Araranguá/SC com bairros mapeados e
                    raio de deslocamento personalizado.
                  </CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <Shield className="h-8 w-8 text-primary mb-2" />
                  <CardTitle>Suplência em cascata</CardTitle>
                  <CardDescription>
                    Se o titular faltar, o melhor suplente assume
                    automaticamente em 45 minutos — ninguém fica na mão.
                  </CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <Star className="h-8 w-8 text-primary mb-2" />
                  <CardTitle>Reputação justa</CardTitle>
                  <CardDescription>
                    Avaliação cega bidirecional liberada após os 7 dias. Ranking
                    transparente com pesos ajustáveis.
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>
        </section>

        <section className="container py-16">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <h2 className="text-3xl font-bold">Como funciona</h2>
            <div className="grid md:grid-cols-3 gap-6 pt-6 text-left">
              <div className="space-y-2">
                <Badge variant="outline" className="text-lg px-3 py-1">
                  1
                </Badge>
                <h3 className="font-semibold text-lg">Estabelecimento publica</h3>
                <p className="text-muted-foreground text-sm">
                  Cria a vaga com categoria, horário, valor e local. O ranking
                  classifica os candidatos automaticamente.
                </p>
              </div>
              <div className="space-y-2">
                <Badge variant="outline" className="text-lg px-3 py-1">
                  2
                </Badge>
                <h3 className="font-semibold text-lg">Seleciona o titular</h3>
                <p className="text-muted-foreground text-sm">
                  Escolhe titular e suplentes. Freelas confirmam presença e
                  suplência fica reservada em cascata.
                </p>
              </div>
              <div className="space-y-2">
                <Badge variant="outline" className="text-lg px-3 py-1">
                  3
                </Badge>
                <h3 className="font-semibold text-lg">Trabalho concluído</h3>
                <p className="text-muted-foreground text-sm">
                  Registro de comparecimento, pagamento e avaliação cega.
                  Reputação atualizada para próximas vagas.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="container py-6 text-sm text-muted-foreground flex flex-col md:flex-row justify-between gap-2">
          <div>© {new Date().getFullYear()} TrampoExpress</div>
          <div className="flex gap-4">
            <Link href="/login">Entrar</Link>
            <Link href="/login">Criar conta</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
