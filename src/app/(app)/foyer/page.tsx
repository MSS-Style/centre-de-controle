import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { CreateHouseholdForm, InviteButton, JoinHouseholdForm } from "./forms";

const card = "rounded-2xl bg-white p-6 shadow-sm ring-1 ring-sand-200";

export default async function FoyerPage() {
  const user = await getCurrentUser();

  if (!user.household) {
    return (
      <>
        <PageHeader title="Notre foyer" subtitle="Le foyer relie vos deux comptes pour partager planning et projets." />
        <div className="grid gap-6 md:grid-cols-2">
          <section className={card}>
            <h2 className="mb-1 text-lg font-extrabold text-ocean-900">Créer un foyer</h2>
            <p className="mb-4 text-sm text-muted">À faire par la première personne qui se connecte.</p>
            <CreateHouseholdForm />
          </section>
          <section className={card}>
            <h2 className="mb-1 text-lg font-extrabold text-ocean-900">Rejoindre un foyer</h2>
            <p className="mb-4 text-sm text-muted">Si tu as reçu un lien d&apos;invitation.</p>
            <JoinHouseholdForm />
          </section>
        </div>
      </>
    );
  }

  const supabase = await createClient();
  const { data: members } = await supabase
    .from("household_members")
    .select("user_id, role, joined_at, profiles(display_name, avatar_url)")
    .eq("household_id", user.household.id)
    .order("joined_at");

  return (
    <>
      <PageHeader title={user.household.name} subtitle="Les membres de votre foyer" />
      <div className="grid gap-6 md:grid-cols-2">
        <section className={card}>
          <h2 className="mb-4 text-lg font-extrabold text-ocean-900">Membres</h2>
          <ul className="space-y-3">
            {(members ?? []).map((m) => {
              const p = (Array.isArray(m.profiles) ? m.profiles[0] : m.profiles) as { display_name: string; avatar_url: string | null } | null;
              return (
                <li key={m.user_id} className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-lagoon-400/20 font-bold text-lagoon-700">
                    {(p?.display_name ?? "?").charAt(0).toUpperCase()}
                  </span>
                  <span className="font-semibold">{p?.display_name ?? "Membre"}</span>
                  {m.user_id === user.id && <span className="text-sm text-muted">(toi)</span>}
                </li>
              );
            })}
          </ul>
        </section>
        <section className={card}>
          <h2 className="mb-1 text-lg font-extrabold text-ocean-900">Inviter ton épouse</h2>
          <p className="mb-4 text-sm text-muted">Elle devra d&apos;abord se connecter avec son compte Google.</p>
          <InviteButton />
        </section>
      </div>
    </>
  );
}
