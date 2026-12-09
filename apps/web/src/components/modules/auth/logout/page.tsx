"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function logout() {
    setBusy(true);
    setMessage("");

    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (res.ok || res.status === 401) {
        router.push("/login");

        return;
      }
    } catch {
      setMessage("Please check your internet and try again.");
      setBusy(false);
      return;
    }

    setMessage("Couldn't log out. Please try again.");
    setBusy(false);
  }

  return (
    <div>
      <button type="button" onClick={logout} disabled={busy}>
        {busy ? "Logging out…" : "Log out"}
      </button>
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
