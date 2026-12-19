import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { JoinHouseholdForm } from "../../foyer/forms";

export default async function RejoindrePage({ params }: PageProps<"/rejoindre/[code]">) {
  const { code } = await params;
  const user = await getCurrentUser();
  if (user.household) redirect("/foyer");

  return (
    <>
      <PageHeader title="Rejoindre le foyer" subtitle="Tu as été invité(e) à rejoindre un foyer." />
      <section className="max-w-md rounded-2xl bg-white p-6 shadow-sm ring-1 ring-sand-200">
        <JoinHouseholdForm defaultCode={code} />
      </section>
    </>
  );
}
