import { ProsePage } from '@/components/prose-page';
import { pageMeta } from '@/lib/metadata';

export const metadata = pageMeta('/how-we-verify', 'How we verify', 'What Verified, Reported and Unconfirmed mean on Interview Hub, and how old questions are handled.');

export default function HowWeVerify() {
  return (
    <ProsePage title="How we verify" lead="Every question carries one of three labels. They describe the evidence, not how good the question is.">
      <section><h2>Verified</h2><p>A moderator saw proof that the interview took place, such as an interview invite. The proof is deleted after it is checked.</p></section>
      <section><h2>Reported</h2><p>A candidate told us, or it appeared in a public post. The report looks sound, but nobody has checked proof.</p></section>
      <section><h2>Unconfirmed</h2><p>A single report with little detail. Treat it as a hint about the round, not a fact.</p></section>
      <section><h2>When a question gets old</h2><p>Interviews change, so recent reports come first. Take-home and AI-augmented rounds fade fastest because companies change them most often. A question that has faded far enough is marked Archived. It keeps its page and drops out of normal results.</p></section>
      <section><h2>No generated questions</h2><p>Software may sort a question into a round or topic. It never writes or rewrites one.</p></section>
    </ProsePage>
  );
}
