"use client";

import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { BottomBar } from "@/components/ui/BottomBar";
import { Button } from "@/components/ui/Button";
import { PasswordField, TextField } from "@/components/ui/TextField";
import { signIn } from "@/lib/data/actions";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    // Read the form, not the state: a password manager can fill it before React is listening.
    const data = new FormData(event.currentTarget);
    const address = String(data.get("email") ?? "").trim();
    const secret = String(data.get("password") ?? "");
    const missing = {
      email: address ? undefined : "Enter your email.",
      password: secret ? undefined : "Enter your password.",
    };
    setErrors(missing);
    if (missing.email || missing.password) {
      form.current?.querySelector<HTMLInputElement>(`input[name="${missing.email ? "email" : "password"}"]`)?.focus();
      return;
    }
    startTransition(async () => {
      try {
        const result = await signIn(address, secret);
        if (result && !result.ok) setErrors({ form: result.message });
      } catch (error) {
        unstable_rethrow(error); // signing in redirects
        setErrors({ form: "Couldn't sign you in. Check your connection and try again." });
      }
    });
  }

  return (
    // post, so a submit before the page is ready can never put the password in the address bar.
    <form ref={form} method="post" noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <div className="flex flex-col gap-2 px-4 py-6">
        <TextField
          label="Email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="next"
          value={email}
          onValueChange={setEmail}
          error={errors.email}
        />
        <PasswordField
          label="Password"
          name="password"
          enterKeyHint="go"
          value={password}
          onValueChange={setPassword}
          error={errors.password}
        />
      </div>
      <BottomBar
        note={
          errors.form ? (
            <span role="alert" className="font-semibold text-flop">
              {errors.form}
            </span>
          ) : (
            ""
          )
        }
      >
        <Button type="submit" size="lg" loading={pending}>
          Sign in
        </Button>
      </BottomBar>
    </form>
  );
}
