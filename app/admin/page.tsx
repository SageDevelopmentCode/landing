import { getDashboardSnapshot } from "@/app/actions/getDashboardSnapshot";
import { getPendingApplicationsCount } from "./_garden/pendingApplications";
import DashboardClient from "./_dashboard/DashboardClient";

export default async function AdminDashboard() {
  const [snapshot, pendingApplications] = await Promise.all([getDashboardSnapshot(), getPendingApplicationsCount()]);
  return <DashboardClient initialSnapshot={snapshot} pendingApplications={pendingApplications} />;
}
