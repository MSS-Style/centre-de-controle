import { createElement } from "react";
import { iconOf } from "@/lib/project-style";

/** Icône d'un projet à partir de sa clé (ex. « plane »). */
export function ProjectIcon({ icon, className }: { icon: string; className?: string }) {
  return createElement(iconOf(icon), { className, "aria-hidden": true });
}
