import type { NextConfig } from "next";

// Appli personnelle : toutes les pages dépendent de l'utilisateur connecté,
// donc on garde le rendu dynamique classique (sans Cache Components).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
