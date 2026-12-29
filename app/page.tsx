import { getSessionUser } from "@/lib/auth/dal";

export default async function Home() {
  const user = await getSessionUser();

  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">
        {user ? `Hello, ${user.name}` : "Welcome to Wardly"}
      </h1>
      <p className="text-muted-foreground">
        This is wardly, the assistant to any ward or branch.
      </p>
    </div>
  );
}
