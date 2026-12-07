import LogoutButton from "@/components/modules/auth/logout/page";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// Next 16 rule (because next.config has cacheComponents): a page that reads cookies
// must say how to wait. "false" = wait for the login check before sending the page.
export const instant = false;

// The server calls the API directly. The /api rewrite is only for the browser.
const API_URL = process.env.API_URL ?? "http://localhost:3001";

export default async function Home() {
  // 1. Read the cookies that came with the browser's request for this page
  const cookieStore = await cookies();

  const res = await fetch(`${API_URL}/auth/me`, {
    headers: { Cookie: cookieStore.toString() },
  });

  if (res.status === 401) redirect("/login");
  if (!res.ok) throw new Error("/auth/me answered " + res.status);

  const user: { name: string } = await res.json();
  return (
    <main>
      <p>Welcome, {user.name}</p>;
      <LogoutButton />
    </main>
  );
}
