import Link from 'next/link';
import { ProsePage } from '@/components/prose-page';
import { pageMeta } from '@/lib/metadata';

export const metadata = pageMeta('/contribute', 'Contribute', 'Share what you were asked in a recent technical interview.');

export default function Contribute() {
  return (
    <ProsePage title="Submit a debrief" lead="Debriefs are not open yet. This is what one will ask for, so you can note it down while it is fresh.">
      <section><h2>What to write down</h2><p>The company, the role, the month, the kind of round, and the questions as closely as you remember them. Note how long it took and whether AI tools were allowed.</p></section>
      <section><h2>What to leave out</h2><p>Names of interviewers, and anything you signed an agreement not to share.</p></section>
      <section><h2>Who sees your name</h2><p>Your name is never shown on a question, and employers cannot get it from us. A moderator reads every debrief before anything is published. Read <Link href="/how-we-verify" className="font-medium text-accent-dark underline">how we verify</Link>.</p></section>
    </ProsePage>
  );
}
