"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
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
  type LucideIcon,
} from "lucide-react";

type NavItem = { href: string; label: string; icon: LucideIcon; color: string };

// Une couleur de la palette voyage par onglet.
const NAV: NavItem[] = [
  { href: "/", label: "Aujourd'hui", icon: Compass, color: "text-terracotta-500" },
  { href: "/planning", label: "Planning", icon: MapIcon, color: "text-ocean-500" },
  { href: "/musculation", label: "Musculation", icon: Dumbbell, color: "text-sunset-via" },
  { href: "/taches", label: "Tâches", icon: ListChecks, color: "text-lagoon-500" },
  { href: "/emails", label: "Emails", icon: Mail, color: "text-ocean-700" },
  { href: "/projets", label: "Projets", icon: Luggage, color: "text-sunset-to" },
];

type Props = { displayName: string; avatarUrl: string | null; householdName: string | null };

export function Sidebar({ displayName, avatarUrl, householdName }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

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
          <p className="px-3 pt-2 text-sm text-muted">Aucun pour l&apos;instant.</p>
          <button
            type="button"
            disabled
            title="Disponible en phase 3"
            className="mt-2 flex w-full items-center gap-2 rounded-xl border border-dashed border-sand-200 px-3 py-2 text-sm font-semibold text-muted opacity-70"
          >
            <Plus className="h-4 w-4" aria-hidden /> Nouvel onglet
          </button>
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
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-sand-200 bg-sand-50/95 px-4 py-3 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-1.5 hover:bg-white" aria-label="Ouvrir le menu">
          <Menu className="h-6 w-6" />
        </button>
        <Plane className="h-5 w-5 text-terracotta-500" aria-hidden />
        <span className="font-extrabold">Centre de contrôle</span>
      </header>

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
