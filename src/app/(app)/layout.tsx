import { Sidebar } from "@/components/sidebar";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("id, title, color, icon, visibility")
    .eq("status", "active")
    .order("position")
    .order("created_at");
  const projects = (data ?? []).map((p) => ({ id: p.id, title: p.title, color: p.color, icon: p.icon, shared: p.visibility === "household" }));

  return (
    <div className="min-h-screen">
      <Sidebar
        displayName={user.displayName}
        avatarUrl={user.avatarUrl}
        householdName={user.household?.name ?? null}
        projects={projects}
      />
      <main className="px-4 pb-28 pt-6 lg:ml-64 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
