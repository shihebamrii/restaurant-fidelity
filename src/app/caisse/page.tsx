import { redirect } from "next/navigation";
import { CashierWorkspace } from "@/components/CashierWorkspace";
import { getStaffSession } from "@/lib/auth";
import { getCashierStats, listAllRewards } from "@/lib/loyalty-service";

export const dynamic = "force-dynamic";

export default async function CashierDashboardPage() {
  const session = await getStaffSession();
  if (!session) {
    redirect("/caisse/connexion");
  }

  const [stats, rewards] = await Promise.all([
    getCashierStats(),
    listAllRewards(),
  ]);

  return (
    <CashierWorkspace
      staff={session}
      initialStats={stats}
      initialRewards={rewards}
    />
  );
}
