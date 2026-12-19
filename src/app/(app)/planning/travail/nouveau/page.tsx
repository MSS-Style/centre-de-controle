import { getCurrentUser } from "@/lib/auth";
import { isISODate, todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/page-header";
import { WorkForm } from "../../work-form";

export default async function NewWorkPage({ searchParams }: PageProps<"/planning/travail/nouveau">) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const date = isISODate(sp.date as string) ? (sp.date as string) : todayISO();
  return (
    <>
      <PageHeader title="Nouvelle garde ou poste" subtitle="Elle apparaîtra dans le planning, en terracotta." />
      <WorkForm defaultDate={date} canShare={!!user.household} />
    </>
  );
}
