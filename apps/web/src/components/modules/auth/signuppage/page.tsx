"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

type SignupValues = {
  name: string;
  gymName: string;
  email: string;
  password: string;
};

export default function SignupForm() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [emailTaken, setEmailTaken] = useState(false);
  const [slow, setSlow] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    defaultValues: { name: "", gymName: "", email: "", password: "" },
  });

  async function onValid(values: SignupValues) {
    setMessage("");
    setEmailTaken(false);
    // Render's free plan sleeps: after 5 seconds, tell the owner why it's slow
    const slowTimer = setTimeout(() => setSlow(true), 5000);

    // Read the timezone at the moment of sending. A click only happens in the browser,
    // so this is the owner's timezone (e.g. "Asia/Tehran"), not the server's.
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, timezone }),
      });

      if (res.ok) {
        // Decision A: register doesn't log in, so the owner logs in on the login page
        router.push("/login");

        return;
      }

      switch (res.status) {
        case 409:
          // Temporary: when register switches to B, the API won't answer 409 anymore
          setEmailTaken(true);
          break;
        case 400:
          setMessage("Please check your details and try again.");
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
      <h1>Create your gym</h1>

      <label htmlFor="name">Your name</label>
      <input
        id="name"
        autoComplete="name"
        aria-invalid={errors.name ? "true" : "false"}
        {...register("name", {
          validate: (v) => v.trim() !== "" || "Please enter your name.",
        })}
      />
      {errors.name && <p role="alert">{errors.name.message}</p>}

      <label htmlFor="gymName">Gym name</label>
      <input
        id="gymName"
        autoComplete="organization"
        aria-invalid={errors.gymName ? "true" : "false"}
        {...register("gymName", {
          validate: (v) => v.trim() !== "" || "Please enter your gym's name.",
          maxLength: {
            value: 100,
            message: "The gym name can be at most 100 characters.",
          },
        })}
      />
      {errors.gymName && <p role="alert">{errors.gymName.message}</p>}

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
        // "new-password" tells password managers to suggest a strong one
        autoComplete="new-password"
        aria-invalid={errors.password ? "true" : "false"}
        {...register("password", {
          required: "Please choose a password.",
          minLength: {
            value: 8,
            message: "The password needs at least 8 characters.",
          },
          maxLength: {
            value: 128,
            message: "The password can be at most 128 characters.",
          },
        })}
      />
      {errors.password && <p role="alert">{errors.password.message}</p>}

      {/* Disabled while sending: a double click would send 2 sign-ups */}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Creating your gym…" : "Create gym"}
      </button>

      {slow && <p>The server is waking up, this can take up to a minute.</p>}
      {emailTaken && (
        <p role="alert">
          This email already has an account.{" "}
          <Link href="/login">Log in instead?</Link>
        </p>
      )}
      {message && <p role="alert">{message}</p>}

      <p>
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </form>
  );
}
