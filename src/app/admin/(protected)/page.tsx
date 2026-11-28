import { requireAdmin } from "@/server/auth";

export default async function Dashboard() {
  const admin = await requireAdmin();
  return <h1 className="text-2xl font-bold">Welcome, {admin.name}</h1>;
}
