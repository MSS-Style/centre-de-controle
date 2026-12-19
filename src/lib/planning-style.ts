import type { ItemType } from "@/lib/planning";

// Une couleur par type, bien distinctes les unes des autres.
export const TYPE_STYLE: Record<ItemType, { label: string; chip: string; dot: string }> = {
  travail: { label: "Mon travail", chip: "bg-terracotta-400/15 text-terracotta-600 ring-terracotta-400/40", dot: "bg-terracotta-500" },
  travail_autre: { label: "Travail du conjoint", chip: "bg-violet-100 text-violet-800 ring-violet-300", dot: "bg-violet-500" },
  couple: { label: "À deux", chip: "bg-pink-100 text-pink-800 ring-pink-300", dot: "bg-pink-500" },
  rdv: { label: "RDV", chip: "bg-ocean-50 text-ocean-700 ring-ocean-500/30", dot: "bg-ocean-500" },
  muscu: { label: "Muscu", chip: "bg-amber-100 text-amber-800 ring-amber-300", dot: "bg-amber-500" },
  echeance: { label: "Échéance projet", chip: "bg-lagoon-400/15 text-lagoon-700 ring-lagoon-500/30", dot: "bg-lagoon-500" },
  ferie: { label: "Jour férié", chip: "bg-stone-100 text-stone-600 ring-stone-300", dot: "bg-stone-400" },
};

