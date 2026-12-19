import { ComingSoon, PageHeader } from "@/components/page-header";

export default function EmailsPage() {
  return (
    <>
      <PageHeader title="Emails à traiter" subtitle="Les emails qui attendent ta réponse" />
      <ComingSoon phase={5}>Lecture seule de Gmail, avec les emails importants qui attendent une réponse.</ComingSoon>
    </>
  );
}
