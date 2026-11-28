"use client";

import { type FormEvent, startTransition, useActionState, useEffect, useRef } from "react";

export type FormState = { errors?: Record<string, string>; message?: string; ok?: boolean };

/**
 * Like useActionState, but submits via onSubmit so React doesn't reset the
 * form on failure: typed values survive a validation error. When the action
 * returns `{ ok: true }` the form is cleared (unless resetOnSuccess is false).
 */
export function useFormAction<S extends FormState = FormState>(
  action: (prev: S, fd: FormData) => Promise<S>,
  initial: S,
  { resetOnSuccess = true } = {},
) {
  const [state, formAction, pending] = useActionState<S, FormData>(action, initial as Awaited<S>);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return { state, onSubmit, pending, formRef, errors: state.errors ?? {} };
}
