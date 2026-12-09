"use client";

import { useState } from "react";

export default function LogoutButton() {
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
        // Full page load, not router.push: with router.push, Back shows the
        // old "Welcome" page from memory after logout (threat model row 1)
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination

        window.location.assign("/login");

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
