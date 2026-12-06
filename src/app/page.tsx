import { PilotApp } from "@/components/pilot-app";
import { getDashboardData } from "@/lib/server/dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getDashboardData();
  return <PilotApp initialData={data} />;
}
