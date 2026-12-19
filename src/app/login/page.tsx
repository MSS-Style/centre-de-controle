import { Plane } from "lucide-react";
import { GoogleButton } from "./google-button";

function safeNext(value: string | string[] | undefined) {
  const v = Array.isArray(value) ? value[0] : value;
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const hasError = params.error !== undefined;

  return (
    <main className="flex min-h-screen items-center justify-center bg-sand-100 px-4">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-sand-50 shadow-lg ring-1 ring-sand-200">
        <div className="bg-sunset px-6 py-10 text-center text-white">
          <Plane className="mx-auto h-10 w-10" aria-hidden />
          <h1 className="mt-3 text-2xl font-extrabold">Centre de contrôle</h1>
          <p className="mt-1 opacity-90">Notre tableau de bord familial</p>
        </div>
        <div className="p-6">
          {hasError && (
            <p className="mb-4 rounded-xl bg-terracotta-400/15 p-3 text-sm text-terracotta-600">
              La connexion n&apos;a pas abouti. Réessaie, et vérifie que ton adresse fait partie des utilisateurs test Google.
            </p>
          )}
          <GoogleButton next={next} />
        </div>
      </div>
    </main>
  );
}
