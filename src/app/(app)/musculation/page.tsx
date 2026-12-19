import { ComingSoon, PageHeader } from "@/components/page-header";

export default function MusculationPage() {
  return (
    <>
      <PageHeader title="Musculation" subtitle="Tes séances, exercices et historique" />
      <ComingSoon phase={2}>Séances datées, exercices à cocher, modèles et historique.</ComingSoon>
    </>
  );
}
