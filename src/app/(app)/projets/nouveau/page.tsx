import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { card } from "@/components/ui";
import { ProjectForm } from "../project-form";

export default async function NewProjectPage() {
  const user = await getCurrentUser();
  return (
    <>
      <PageHeader title="Nouvel onglet projet" subtitle="Il apparaîtra dans la barre de gauche." />
      <div className={`${card} max-w-2xl`}>
        <ProjectForm canShare={!!user.household} />
      </div>
    </>
  );
}
