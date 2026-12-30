"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface AuthFormProps {
  mode: "login" | "signup";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isSignup = mode === "signup";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = isSignup ? "/api/auth/signup" : "/api/auth/login";
      const payload = isSignup
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fafafa] px-4 py-12">
      <div className="w-full max-w-[380px] rounded-[12px] border border-[#e4e4e7] bg-white p-6">
        <div className="mb-6">
          <h1 className="text-[19px] font-normal leading-[1.3] tracking-[-0.02em] text-[#09090b]">
            {isSignup ? (
              <>
                Create your
                <br />
                <span className="text-[#dc2626]">Task Board</span> account
              </>
            ) : (
              <>
                Sign in to
                <br />
                <span className="text-[#dc2626]">Task Board</span>
              </>
            )}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div className="floating-field">
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder=" "
                className="floating-input"
              />
              <label htmlFor="name" className="floating-label">
                Full name
              </label>
            </div>
          )}

          <div className="floating-field">
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder=" "
              className="floating-input"
            />
            <label htmlFor="email" className="floating-label">
              Email address
            </label>
          </div>

          <div className="floating-field">
            <input
              id="password"
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
              minLength={isSignup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder=" "
              className="floating-input"
            />
            <label htmlFor="password" className="floating-label">
              Password
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[4px] border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-normal text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="clarity-transition inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-[#09090b] px-4 text-[13px] font-normal text-white hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-75"
          >
            {submitting ? (
              <>
                <span className="clarity-spinner" aria-hidden="true" />
                <span>
                  {isSignup ? "Creating account..." : "Signing in..."}
                </span>
              </>
            ) : isSignup ? (
              "Create account"
            ) : (
              "Sign in"
            )}
          </button>
        </form>

        <p className="mt-5 text-center text-[13px] font-normal text-[#71717a]">
          {isSignup ? "Already have an account? " : "Don't have an account? "}
          <Link
            href={isSignup ? "/login" : "/signup"}
            className="font-normal text-[#09090b] underline-offset-4 hover:underline"
          >
            {isSignup ? "Sign in" : "Create one"}
          </Link>
        </p>
      </div>
    </main>
  );
}
