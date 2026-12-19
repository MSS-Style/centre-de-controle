import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parisDate, parisTime } from "@/lib/dates";
import { PageHeader } from "@/components/page-header";
import { WorkForm } from "../../work-form";

export default async function EditWorkPage({ params }: PageProps<"/planning/travail/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data: ev } = await supabase
    .from("work_events")
    .select("id, owner_id, title, kind, starts_at, ends_at, note, visibility")
    .eq("id", id)
    .maybeSingle();
  if (!ev) notFound();

  return (
    <>
      <PageHeader title="Modifier l'événement" />
      <WorkForm
        defaultDate={parisDate(ev.starts_at)}
        canShare={!!user.household}
        initial={{
          id: ev.id,
          title: ev.title,
          kind: ev.kind,
          date: parisDate(ev.starts_at),
          start: parisTime(ev.starts_at),
          end: parisTime(ev.ends_at),
          note: ev.note,
          shared: ev.visibility === "household",
          mine: ev.owner_id === user.id,
        }}
      />
    </>
  );
}
