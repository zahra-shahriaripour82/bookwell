"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

type LoginValues = {
  email: string;
  password: string;
  rememberMe: boolean;
};

export default function LoginForm() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [slow, setSlow] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    defaultValues: { email: "", password: "", rememberMe: false },
  });

  async function onValid(values: LoginValues) {
    setMessage("");
    // Render's free plan sleeps: after 5 seconds, tell the coach why it's slow
    const slowTimer = setTimeout(() => setSlow(true), 5000);

    try {
      // A relative URL = our own site, so the browser keeps the cookie (the /api rewrite)
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (res.ok) {
        // window.location.assign("/");
        router.push("/");
        return;
      }

      const body = await res.json().catch(() => null);

      switch (res.status) {
        case 401:
          // One message for a wrong email AND a wrong password (no enumeration, threat row 5)
          setMessage("Email or password is wrong. Please try again.");
          break;
        case 429:
          // The API's own text: "Too many attempts. Please wait 10 minutes, or reset your password."
          setMessage(
            body?.error?.message ??
              "Too many attempts. Please wait 10 minutes.",
          );
          break;
        case 400:
          setMessage("Please enter a valid email and password.");
          break;
        default:
          setMessage("Something went wrong. Please try again.");
      }
    } catch {
      // No internet, or the server didn't answer
      setMessage("Something went wrong. Please try again.");
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
    }
  }

  return (
    // noValidate: show our own messages instead of the browser's popups
    <form onSubmit={handleSubmit(onValid)} noValidate>
      <h1>Log in</h1>

      <label htmlFor="email">Email</label>
      <input
        id="email"
        type="email"
        autoComplete="email"
        aria-invalid={errors.email ? "true" : "false"}
        {...register("email", {
          required: "Please enter your email.",
          pattern: {
            value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            message: "Please enter a valid email.",
          },
        })}
      />
      {errors.email && <p role="alert">{errors.email.message}</p>}

      <label htmlFor="password">Password</label>
      <input
        id="password"
        type="password"
        autoComplete="current-password"
        aria-invalid={errors.password ? "true" : "false"}
        {...register("password", { required: "Please enter your password." })}
      />
      {errors.password && <p role="alert">{errors.password.message}</p>}

      <label>
        <input type="checkbox" {...register("rememberMe")} />
        Remember me
      </label>

      {/* Disabled while sending: a double click would count as 2 wrong tries */}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Logging in…" : "Log in"}
      </button>

      {slow && <p>The server is waking up, this can take up to a minute.</p>}
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
