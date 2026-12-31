import Link from 'next/link';

const COLUMNS = [
  { title: 'Browse', links: [['/companies', 'Companies'], ['/roles', 'Roles'], ['/topics', 'Topics'], ['/rounds', 'Rounds'], ['/practice', 'Practice']] },
  { title: 'Contribute', links: [['/contribute', 'Submit a debrief'], ['/how-we-verify', 'How we verify']] },
] as const;

export function ContributeBand() {
  return (
    <div className="bg-accent-dark text-white">
      <div className="wrap flex flex-col justify-between gap-5 py-7 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Sat an interview recently?</h2>
          <p className="mt-1 max-w-[64ch] text-sm">Tell the next person what came up. Your name is never shown on a question or shared with an employer.</p>
        </div>
        <Link href="/contribute" className="btn flex-none bg-white text-accent-dark hover:bg-bg focus-visible:outline-white">Submit a debrief</Link>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface text-subtle">
      <div className="wrap grid grid-cols-2 gap-x-10 gap-y-4 py-8 md:grid-cols-[2.4fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <p className="flex min-h-11 items-center text-[15px] font-semibold text-ink">Interview Hub</p>
          <p className="max-w-[48ch] text-muted-text">An archive of technical interview questions asked by companies hiring in India. Every question shows when it was asked, in which round, and how it was verified.</p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="flex min-h-11 items-center font-semibold">{c.title}</h2>
            <ul>{c.links.map(([href, label]) => <li key={href}><Link href={href} className="flex min-h-11 items-center hover:text-accent-dark hover:underline md:min-h-8">{label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
