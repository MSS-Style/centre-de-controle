import { ComingSoon, PageHeader } from "@/components/page-header";

export default function ProjetsPage() {
  return (
    <>
      <PageHeader title="Projets" subtitle="Vos projets perso et communs" />
      <ComingSoon phase={3}>Chaque projet aura son onglet dans la barre de gauche, avec avancement, étapes et journal.</ComingSoon>
    </>
  );
}
