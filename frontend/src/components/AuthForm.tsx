"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/store/auth";

const DEMO = [
  { label: "Admin", email: "admin@example.com", password: "Admin@123" },
  { label: "User", email: "riya@example.com", password: "User@1234" },
];

// only allow redirects inside our own app
const safeNext = (next: string | null) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const { login, signup } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const isLogin = mode === "login";

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: "" }));
  };

  const validate = () => {
    const er: Record<string, string> = {};
    if (!isLogin && form.name.trim().length < 2) er.name = "Enter your name";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = "Enter a valid email";
    if (isLogin && !form.password) er.password = "Enter your password";
    if (!isLogin && (form.password.length < 8 || !/\d/.test(form.password) || !/[a-z]/i.test(form.password)))
      er.password = "Use 8+ characters with a letter and a number";
    setErrors(er);
    return !Object.keys(er).length;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const user = isLogin ? await login(form.email, form.password) : await signup(form.name, form.email, form.password);
      toast.success(isLogin ? `Welcome back, ${user.name.split(" ")[0]}` : "Account created");
      router.replace(safeNext(params.get("next")));
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else toast.error(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{isLogin ? "Sign in to your account" : "Create your account"}</h1>
      <p className="mt-2 text-sm text-slate-500">
        {isLogin ? "New here? " : "Already have an account? "}
        <Link href={isLogin ? "/signup" : "/login"} className="font-medium text-brand-600 hover:text-brand-700">
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        {!isLogin && (
          <Field label="Full name" error={errors.name}>
            <Input value={form.name} onChange={set("name")} autoComplete="name" placeholder="Jane Doe" error={errors.name} />
          </Field>
        )}
        <Field label="Email" error={errors.email}>
          <Input type="email" value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@company.com" error={errors.email} />
        </Field>
        <Field label="Password" error={errors.password} hint={!isLogin ? "At least 8 characters, with a letter and a number" : undefined}>
          <Input
            type="password"
            value={form.password}
            onChange={set("password")}
            autoComplete={isLogin ? "current-password" : "new-password"}
            placeholder="••••••••"
            error={errors.password}
          />
        </Field>
        <Button type="submit" loading={loading} className="w-full">
          {isLogin ? "Sign in" : "Create account"}
        </Button>
      </form>

      {isLogin && (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Demo accounts</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DEMO.map((d) => (
              <button
                key={d.label}
                type="button"
                onClick={() => setForm({ name: "", email: d.email, password: d.password })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:border-brand-500 hover:bg-brand-50"
              >
                <span className="block font-medium text-slate-800">{d.label}</span>
                <span className="block truncate text-xs text-slate-500">{d.email}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
