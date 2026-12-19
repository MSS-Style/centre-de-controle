import type { MetadataRoute } from "next";

// Fiche de l'appli pour l'installer sur l'écran d'accueil du téléphone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Centre de contrôle",
    short_name: "Contrôle",
    description: "Notre tableau de bord familial",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbf7f0",
    theme_color: "#0e5e7b",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Planning", url: "/planning" },
      { name: "Musculation", url: "/musculation" },
      { name: "Tâches", url: "/taches" },
      { name: "Emails", url: "/emails" },
    ],
  };
}
