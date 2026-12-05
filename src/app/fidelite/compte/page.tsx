import { redirect } from "next/navigation";
import { ClientDashboardView } from "@/components/ClientDashboardView";
import { getClientSession } from "@/lib/auth";
import { getClientDashboard } from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export default async function ClientAccountPage() {
  const session = await getClientSession();
  if (!session) {
    redirect("/fidelite");
  }

  try {
    const data = await getClientDashboard(session.id);
    return <ClientDashboardView initialData={data} />;
  } catch {
    redirect("/fidelite");
  }
}
