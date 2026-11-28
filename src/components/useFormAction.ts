"use client";

import { type FormEvent, startTransition, useActionState, useEffect, useRef } from "react";

export type FormState = { errors?: Record<string, string>; message?: string; ok?: boolean };

const UNEXPECTED = "Something went wrong and nothing was saved. Please try again.";

/** Next.js signals redirects/not-found by throwing errors with a NEXT_ digest; those must propagate. */
function isNextControlFlow(e: unknown): boolean {
  const digest = (e as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && digest.startsWith("NEXT_");
}

/**
 * Like useActionState, but:
 * - submits via onSubmit so React doesn't reset the form: typed values survive an error;
 * - an unexpected failure (server error, request too large, network) becomes a form message
 *   instead of replacing the page;
 * - when the action returns `{ ok: true }` the form is cleared (unless resetOnSuccess is false).
 * `beforeSubmit` can return field errors to stop the submit on the client.
 */
export function useFormAction<S extends FormState = FormState>(
  action: (prev: S, fd: FormData) => Promise<S>,
  initial: S,
  {
    resetOnSuccess = true,
    beforeSubmit,
  }: { resetOnSuccess?: boolean; beforeSubmit?: (fd: FormData) => Record<string, string> | null } = {},
) {
  const [state, formAction, pending] = useActionState<S, FormData | { clientErrors: Record<string, string> }>(
    async (prev, input) => {
      if (!(input instanceof FormData)) {
        return { ...prev, errors: input.clientErrors, message: "Please fix the highlighted fields.", ok: false } as S;
      }
      try {
        return await action(prev, input);
      } catch (e) {
        if (isNextControlFlow(e)) throw e;
        console.error(e);
        return { ...prev, errors: {}, message: UNEXPECTED, ok: false } as S;
      }
    },
    initial as Awaited<S>,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const clientErrors = beforeSubmit?.(fd);
    startTransition(() => formAction(clientErrors && Object.keys(clientErrors).length ? { clientErrors } : fd));
  }

  return { state, onSubmit, pending, formRef, errors: state.errors ?? {} };
}
