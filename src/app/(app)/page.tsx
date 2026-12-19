import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { ComingSoon, PageHeader } from "@/components/page-header";

export default async function TodayPage() {
  const user = await getCurrentUser();
  const today = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(new Date());

  return (
    <>
      <PageHeader title={`Bonjour ${user.displayName} 👋`} subtitle={`Aujourd'hui, ${today}`} />

      {!user.household && (
        <div className="bg-sunset mb-6 rounded-2xl p-6 text-white shadow-sm">
          <p className="text-lg font-extrabold">Première étape : créer votre foyer</p>
          <p className="mt-1 opacity-90">Le foyer relie ton compte à celui de ton épouse pour partager le planning et les projets.</p>
          <Link href="/foyer" className="mt-4 inline-block rounded-xl bg-white px-4 py-2 font-bold text-terracotta-600 hover:bg-sand-50">
            Créer ou rejoindre un foyer
          </Link>
        </div>
      )}

      <ComingSoon phase={6}>
        Ici s&apos;afficheront tes RDV du jour, ta séance de muscu, tes tâches urgentes, les emails à traiter et les projets actifs.
      </ComingSoon>
    </>
  );
}
