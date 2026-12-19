import { ComingSoon, PageHeader } from "@/components/page-header";

export default function PlanningPage() {
  return (
    <>
      <PageHeader title="Planning" subtitle="Travail, RDV, muscu et échéances au même endroit" />
      <ComingSoon phase={4}>Vues jour, semaine et mois, synchronisées avec Google Agenda.</ComingSoon>
    </>
  );
}
