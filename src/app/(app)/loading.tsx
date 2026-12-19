// Affiché instantanément pendant le chargement d'une page (le menu reste visible).
export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Chargement">
      <div className="mb-6 h-9 w-56 rounded-xl bg-sand-200" />
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-40 rounded-2xl bg-white ring-1 ring-sand-200" />
        ))}
      </div>
    </div>
  );
}
