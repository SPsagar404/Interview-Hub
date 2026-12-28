import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
const newPassword = z.string().min(10, 'Use a password of at least 10 characters.').max(128, 'Use a password of at most 128 characters.');
const handle = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/, 'Use 3 to 20 letters, numbers or underscores.');

export const signInForm = z.object({ email, password: z.string().min(1, 'Enter your password.') });
export const registerForm = z.object({ email, handle, password: newPassword });
export const emailForm = z.object({ email });
export const passwordForm = z.object({ password: newPassword });
export const handleForm = z.object({ handle });
export const trackForm = z.object({
  companyName: z.string().trim().min(1, 'Enter the company.').max(100),
  roleTitle: z.string().trim().min(1, 'Enter the role.').max(100),
  roundType: z.string(),
  // The input gives local time with no zone. Date reads it as local, and the API stores UTC.
  scheduledAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Choose a date and time.').transform((v) => new Date(v).toISOString()),
});

/** Same rule as the API: only paths on this site. */
export const safeNext = (next: string | null): string =>
  next && next.length < 300 && /^\/(?![/\\])[\w\-./?=&%+]*$/.test(next) ? next : '/me/interviews';

/** Whole calendar days in the viewer's time zone, so "tomorrow" is right late at night. */
export function daysUntil(iso: string, now = new Date()): string {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(new Date(iso)) - midnight(now)) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}
