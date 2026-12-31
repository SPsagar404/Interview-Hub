import Link from 'next/link';
import { ProsePage } from '@/components/prose-page';
import { pageMeta } from '@/lib/metadata';

export const metadata = pageMeta('/contribute', 'Contribute', 'Share what you were asked in a recent technical interview.');

export default function Contribute() {
  return (
    <ProsePage title="Submit a debrief" lead="Tell the next person what came up. It takes about five minutes, and is easiest while the interview is fresh.">
      <p><Link href="/me/debriefs/new" className="btn bg-accent-dark text-sm text-white hover:bg-accent-text">Write a debrief</Link></p>
      <section><h2>What to write down</h2><p>The company, the role, the month, the kind of round, and the questions as closely as you remember them. Note how long it took and whether AI tools were allowed.</p></section>
      <section><h2>What to leave out</h2><p>Names of interviewers, and anything you signed an agreement not to share. We publish questions exactly as you write them, so one that names a person cannot be used.</p></section>
      <section><h2>Who sees your name</h2><p>Your name is never shown on a question, and employers cannot get it from us. A moderator reads every debrief before anything is published, and does not see who sent it. Read <Link href="/how-we-verify" className="font-medium text-accent-dark underline">how we verify</Link>.</p></section>
    </ProsePage>
  );
}
