import { ComingSoon, PageHeader } from "@/components/page-header";

export default function TachesPage() {
  return (
    <>
      <PageHeader title="Tâches" subtitle="Ce qu'il reste à faire" />
      <ComingSoon phase={2}>Liste avec cases à cocher, priorité, échéance et notes.</ComingSoon>
    </>
  );
}
