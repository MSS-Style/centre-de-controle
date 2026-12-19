// Couleurs et icônes possibles pour un onglet projet (thème voyage).
import {
  Baby,
  Briefcase,
  Camera,
  Car,
  Compass,
  GraduationCap,
  Hammer,
  Heart,
  House,
  Luggage,
  Mountain,
  PiggyBank,
  Plane,
  Sailboat,
  Sprout,
  Tent,
  TreePalm,
  type LucideIcon,
} from "lucide-react";

export const PROJECT_COLORS = {
  ocean: { label: "Océan", dot: "bg-ocean-500", text: "text-ocean-700", soft: "bg-ocean-50", bar: "bg-ocean-500" },
  lagoon: { label: "Lagon", dot: "bg-lagoon-500", text: "text-lagoon-700", soft: "bg-lagoon-400/15", bar: "bg-lagoon-500" },
  terracotta: { label: "Terracotta", dot: "bg-terracotta-500", text: "text-terracotta-600", soft: "bg-terracotta-400/15", bar: "bg-terracotta-500" },
  sunset: { label: "Coucher de soleil", dot: "bg-sunset", text: "text-sunset-via", soft: "bg-sunset-from/15", bar: "bg-sunset" },
  sand: { label: "Sable", dot: "bg-sand-200", text: "text-ink", soft: "bg-sand-100", bar: "bg-sand-200" },
  plum: { label: "Prune", dot: "bg-sunset-to", text: "text-sunset-to", soft: "bg-sunset-to/10", bar: "bg-sunset-to" },
} as const;
export type ProjectColor = keyof typeof PROJECT_COLORS;

export const PROJECT_ICONS: Record<string, { label: string; icon: LucideIcon }> = {
  luggage: { label: "Valise", icon: Luggage },
  plane: { label: "Avion", icon: Plane },
  palm: { label: "Palmier", icon: TreePalm },
  sailboat: { label: "Voilier", icon: Sailboat },
  mountain: { label: "Montagne", icon: Mountain },
  tent: { label: "Tente", icon: Tent },
  compass: { label: "Boussole", icon: Compass },
  camera: { label: "Appareil photo", icon: Camera },
  house: { label: "Maison", icon: House },
  hammer: { label: "Travaux", icon: Hammer },
  car: { label: "Voiture", icon: Car },
  piggy: { label: "Budget", icon: PiggyBank },
  briefcase: { label: "Travail", icon: Briefcase },
  graduation: { label: "Formation", icon: GraduationCap },
  baby: { label: "Enfant", icon: Baby },
  heart: { label: "Couple", icon: Heart },
  sprout: { label: "Jardin", icon: Sprout },
};

export function colorOf(c: string) {
  return PROJECT_COLORS[(c in PROJECT_COLORS ? c : "ocean") as ProjectColor];
}
export function iconOf(i: string): LucideIcon {
  return (PROJECT_ICONS[i] ?? PROJECT_ICONS.luggage).icon;
}

export type SidebarProject = { id: string; title: string; color: string; icon: string; shared: boolean };
