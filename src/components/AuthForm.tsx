"use client";

import Image from "next/image";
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
      <div className="w-full max-w-[380px] rounded-xl border border-[#e4e4e7] bg-white p-6">
        <div className="mb-6 border-b border-[#e4e4e7] pb-4">
          <Image
            src="/company-logo.png"
            alt="Digitally Next"
            width={148}
            height={46}
            priority
            className="h-8 w-auto object-contain"
          />
          <h1 className="mt-4 text-[18px] font-semibold tracking-[-0.02em] text-[#09090b]">
            {isSignup ? "Create your account" : "Sign in to Task Board"}
          </h1>
          <p className="mt-1 text-[13px] text-[#71717a]">
            {isSignup
              ? "Set up your workspace to manage tasks."
              : "Enter your credentials to open your board."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div>
              <label
                htmlFor="name"
                className="mb-1.5 block text-[13px] font-medium text-[#09090b]"
              >
                Full name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                className="clarity-transition block h-9 w-full rounded-[6px] border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#09090b] placeholder:text-[#a1a1aa] focus:border-[#09090b] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-[13px] font-medium text-[#09090b]"
            >
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="clarity-transition block h-9 w-full rounded-[6px] border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#09090b] placeholder:text-[#a1a1aa] focus:border-[#09090b] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-[13px] font-medium text-[#09090b]"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
              minLength={isSignup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSignup ? "At least 8 characters" : "••••••••"}
              className="clarity-transition block h-9 w-full rounded-[6px] border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#09090b] placeholder:text-[#a1a1aa] focus:border-[#09090b] focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="clarity-transition h-9 w-full cursor-pointer rounded-[6px] bg-[#09090b] px-4 text-[13px] font-medium text-white hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? isSignup
                ? "Creating account..."
                : "Signing in..."
              : isSignup
              ? "Create account"
              : "Sign in"}
          </button>
        </form>

        <p className="mt-5 text-center text-[13px] text-[#71717a]">
          {isSignup ? "Already have an account? " : "Don't have an account? "}
          <Link
            href={isSignup ? "/login" : "/signup"}
            className="font-medium text-[#09090b] underline-offset-4 hover:underline"
          >
            {isSignup ? "Sign in" : "Create one"}
          </Link>
        </p>
      </div>
    </main>
  );
}
