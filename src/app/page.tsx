import { redirect } from "next/navigation";
import { TaskBoard } from "@/components/TaskBoard";
import { getSessionUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return <TaskBoard user={user} />;
}
