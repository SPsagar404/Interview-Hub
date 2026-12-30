import { normaliseBody } from '../db/fingerprint';

export interface NamedRole { id: string; title: string; titleVariants: string[] }

/** "Backend developer", "back end engineers" and "Backend Engineer" are one name. */
const canon = (text: string) => normaliseBody(text)
  .replace(/\b(developers?|devs?|engineers|engineering)\b/g, 'engineer')
  .replace(/\bfull ?stack\b/g, 'full stack').replace(/\bfront ?end\b/g, 'frontend').replace(/\bback ?end\b/g, 'backend').trim();

function names(roles: NamedRole[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const r of roles)
    for (const name of [r.title, ...r.titleVariants].map(canon)) if (name) out.set(name, (out.get(name) ?? new Set()).add(r.id));
  return out;
}

/**
 * Splits a search into the roles it names and the words left over, so "sde razorpay" is a role and a company.
 * The longest name wins: "sde 2 backend" is the backend role, not every SDE.
 */
export function findRoles(text: string, roles: NamedRole[]): { found: { phrase: string; roleIds: string[] }[]; rest: string[] } {
  const known = names(roles);
  const words = text.split(/\s+/).filter(Boolean);
  const found: { phrase: string; roleIds: string[] }[] = [];
  const rest: string[] = [];
  for (let i = 0; i < words.length;) {
    let end = words.length;
    while (end > i && !known.has(canon(words.slice(i, end).join(' ')))) end--;
    if (end === i) rest.push(words[i++]!);
    else {
      const phrase = words.slice(i, end).join(' ');
      found.push({ phrase, roleIds: [...known.get(canon(phrase))!] });
      i = end;
    }
  }
  return { found, rest };
}

/** Every role a job title could mean: "SDE 2 Backend" is both an SDE and a backend job. A person confirms them. */
export function suggestRoles(title: string, roles: NamedRole[]): string[] {
  const padded = ` ${canon(title)} `;
  return [...new Set([...names(roles)].filter(([name]) => padded.includes(` ${name} `)).flatMap(([, ids]) => [...ids]))];
}
