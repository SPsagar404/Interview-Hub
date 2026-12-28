import { createHash } from 'node:crypto';

/** Case, punctuation and spacing differences do not make a new question. Symbols such as + and # do (C++ / C#). */
export function normaliseBody(body: string): string {
  return body
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}+#]+/gu, ' ')
    .trim();
}

/** Company is part of the hash: the same question at two companies is two facts, not one. */
export function fingerprint(companyId: string | null, body: string): string {
  return createHash('sha256').update(`${companyId ?? ''}\n${normaliseBody(body)}`).digest('hex');
}
