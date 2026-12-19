"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { colorOf, type SidebarProject } from "@/lib/project-style";
import { ProjectIcon } from "@/components/project-icon";
import { reorderProjects } from "@/app/(app)/projets/actions";
import {
  Compass,
  Map as MapIcon,
  Dumbbell,
  ListChecks,
  Mail,
  Luggage,
  Plus,
  House,
  LogOut,
  Menu,
  X,
  Plane,
  Users,
  type LucideIcon,
} from "lucide-react";

type NavItem = { href: string; label: string; icon: LucideIcon; color: string };

// Une couleur de la palette voyage par onglet.
const NAV: NavItem[] = [
  { href: "/", label: "Aujourd'hui", icon: Compass, color: "text-terracotta-500" },
  { href: "/planning", label: "Planning", icon: MapIcon, color: "text-ocean-500" },
  { href: "/musculation", label: "Musculation", icon: Dumbbell, color: "text-amber-500" },
  { href: "/taches", label: "Tâches", icon: ListChecks, color: "text-lagoon-500" },
  { href: "/emails", label: "Emails", icon: Mail, color: "text-ocean-700" },
  { href: "/projets", label: "Projets", icon: Luggage, color: "text-sunset-to" },
];

type Props = { displayName: string; avatarUrl: string | null; householdName: string | null; projects: SidebarProject[] };

export function Sidebar({ displayName, avatarUrl, householdName, projects }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    // Un onglet projet est surligné à part : « Projets » ne l'est que pour la liste.
    if (href === "/projets") return pathname === "/projets" || pathname === "/projets/nouveau";
    return pathname.startsWith(href);
  };

  const content = (
    <div className="flex h-full flex-col">
      <div className="bg-sunset flex items-center gap-2 px-5 py-5 text-white">
        <Plane className="h-6 w-6" aria-hidden />
        <div>
          <p className="text-lg font-extrabold leading-tight">Centre de contrôle</p>
          <p className="text-xs opacity-90">{householdName ?? "Foyer à créer"}</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navigation principale">
        <ul className="space-y-1">
          {NAV.map(({ href, label, icon: Icon, color }) => {
            const active = isActive(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition ${
                    active ? "bg-white text-ink shadow-sm ring-1 ring-sand-200" : "text-ink/80 hover:bg-white/70"
                  }`}
                >
                  <Icon className={`h-5 w-5 ${color}`} aria-hidden />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-6">
          <p className="px-3 text-xs font-bold uppercase tracking-wider text-muted">Mes onglets projet</p>
          <ProjectTabs projects={projects} pathname={pathname} onNavigate={() => setOpen(false)} />
          <Link
            href="/projets/nouveau"
            onClick={() => setOpen(false)}
            className="mt-2 flex w-full items-center gap-2 rounded-xl border border-dashed border-sand-200 px-3 py-2 text-sm font-semibold text-ocean-700 hover:bg-white/70"
          >
            <Plus className="h-4 w-4" aria-hidden /> Nouvel onglet
          </Link>
        </div>
      </nav>

      <div className="border-t border-sand-200 px-3 py-3">
        <Link
          href="/foyer"
          onClick={() => setOpen(false)}
          className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold ${
            isActive("/foyer") ? "bg-white shadow-sm ring-1 ring-sand-200" : "hover:bg-white/70"
          }`}
        >
          <House className="h-5 w-5 text-lagoon-700" aria-hidden /> Notre foyer
        </Link>
        <div className="mt-2 flex items-center gap-3 px-3 py-2">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ocean-100 text-sm font-bold text-ocean-700">
              {displayName.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="flex-1 truncate text-sm font-semibold">{displayName}</span>
          <form action="/auth/signout" method="post">
            <button type="submit" title="Se déconnecter" className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-terracotta-600">
              <LogOut className="h-4 w-4" aria-hidden />
              <span className="sr-only">Se déconnecter</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Barre du haut, uniquement sur téléphone */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-sand-200 bg-sand-50/95 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-1.5 hover:bg-white" aria-label="Ouvrir le menu">
          <Menu className="h-6 w-6" />
        </button>
        <Plane className="h-5 w-5 text-terracotta-500" aria-hidden />
        <span className="font-extrabold">Centre de contrôle</span>
      </header>

      {/* Barre d'onglets en bas, uniquement sur téléphone (accès en un pouce) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-sand-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        aria-label="Onglets"
      >
        <ul className="grid grid-cols-5">
          {NAV.filter((n) => n.href !== "/projets").map(({ href, label, icon: Icon, color }) => {
            const active = isActive(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${active ? "text-ink" : "text-muted"}`}
                >
                  <Icon className={`h-5 w-5 ${active ? color : ""}`} aria-hidden />
                  {label === "Aujourd'hui" ? "Auj." : label === "Musculation" ? "Muscu" : label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Barre latérale fixe sur ordinateur */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-sand-200 bg-sand-100 lg:block">{content}</aside>

      {/* Menu coulissant sur téléphone */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-sand-100 shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-2 top-2 z-10 rounded-lg p-1.5 text-white hover:bg-white/20"
              aria-label="Fermer le menu"
            >
              <X className="h-5 w-5" />
            </button>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}

// Onglets projet : cliquer pour ouvrir, glisser-déposer pour réordonner (ordinateur).
function ProjectTabs({ projects, pathname, onNavigate }: { projects: SidebarProject[]; pathname: string; onNavigate: () => void }) {
  const [order, setOrder] = useState<SidebarProject[] | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [, start] = useTransition();
  const list = order ?? projects;

  if (projects.length === 0) return <p className="px-3 pt-2 text-sm text-muted">Aucun pour l&apos;instant.</p>;

  function onDragOver(e: React.DragEvent, overId: string) {
    e.preventDefault();
    if (!dragId || dragId === overId) return;
    const next = [...list];
    const from = next.findIndex((p) => p.id === dragId);
    const to = next.findIndex((p) => p.id === overId);
    next.splice(to, 0, next.splice(from, 1)[0]);
    setOrder(next);
  }

  function onDrop() {
    setDragId(null);
    if (order) start(async () => {
      await reorderProjects(order.map((p) => p.id));
      setOrder(null);
    });
  }

  return (
    <ul className="mt-2 space-y-1">
      {list.map((p) => {
        const c = colorOf(p.color);
              const active = pathname === `/projets/${p.id}`;
        return (
          <li
            key={p.id}
            draggable
            onDragStart={() => setDragId(p.id)}
            onDragOver={(e) => onDragOver(e, p.id)}
            onDrop={onDrop}
            onDragEnd={onDrop}
            className={dragId === p.id ? "opacity-50" : ""}
          >
            <Link
              href={`/projets/${p.id}`}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                active ? "bg-white text-ink shadow-sm ring-1 ring-sand-200" : "text-ink/80 hover:bg-white/70"
              }`}
            >
              <ProjectIcon icon={p.icon} className={`h-4 w-4 shrink-0 ${c.text}`} />
              <span className="flex-1 truncate">{p.title}</span>
              {p.shared && <Users className="h-3.5 w-3.5 shrink-0 text-lagoon-700" aria-label="Partagé" />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
