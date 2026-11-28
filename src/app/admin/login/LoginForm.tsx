"use client";

import { Alert, Button, Field, inputClass } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { login } from "./actions";

export function LoginForm() {
  const { state, onSubmit, pending } = useFormAction(login, {}, { resetOnSuccess: false });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {state.message && <Alert>{state.message}</Alert>}
      <Field label="Email" htmlFor="email">
        <input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
      </Field>
      <Field label="Password" htmlFor="password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
