'use client';

import { type ComponentProps, type FormEvent, type ReactNode, useId, useState } from 'react';
import type { z } from 'zod';
import { ApiError } from '@/lib/client-api';

const input = 'mt-1 h-11 w-full rounded-sm border border-control bg-surface px-3 text-base text-ink aria-[invalid=true]:border-danger';

export function Field({ label, note, error, ...props }: { label: string; note?: string; error?: string } & ComponentProps<'input'>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input id={id} className={input} aria-invalid={error ? true : undefined} aria-describedby={error || note ? `${id}-note` : undefined} {...props} />
      {(error || note) && <p id={`${id}-note`} className={`mt-1 text-xs ${error ? 'text-danger-text' : 'text-muted-text'}`}>{error ?? note}</p>}
    </div>
  );
}

export function SelectField({ label, children, ...props }: { label: string } & ComponentProps<'select'>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <select id={id} className={input} {...props}>{children}</select>
    </div>
  );
}

/** Checks the fields with a schema, runs the submit, and puts each message where it belongs. */
export function useForm<S extends z.ZodType>(schema: S, submit: (values: z.output<S>, form: HTMLFormElement) => Promise<void>) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const parsed = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) {
      const found: Record<string, string> = {};
      for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message;
      setErrors(found);
      (form.elements.namedItem(Object.keys(found)[0]!) as HTMLElement | null)?.focus();
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await submit(parsed.data, form);
    } catch (error) {
      setErrors({ form: error instanceof ApiError ? error.message : 'Something went wrong. Try again.' });
    } finally {
      setBusy(false);
    }
  };
  return { errors, busy, onSubmit };
}

export const FormError = ({ children }: { children?: ReactNode }) =>
  children ? <p role="alert" className="rounded-sm border border-danger bg-surface px-3 py-2.5 text-danger-text">{children}</p> : null;

export const Submit = ({ busy, children }: { busy: boolean; children: ReactNode }) => (
  <button disabled={busy} className="btn w-full bg-accent-dark text-sm text-white hover:bg-accent-text disabled:opacity-60">{children}</button>
);

export function AuthCard({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[420px] px-4 pt-10">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {lead && <p className="mt-1.5 text-sm text-subtle">{lead}</p>}
      <div className="mt-6 grid gap-4">{children}</div>
    </div>
  );
}
