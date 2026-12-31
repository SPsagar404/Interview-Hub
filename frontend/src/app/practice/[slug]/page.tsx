import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Answer } from '@/components/answer';
import { Quiz } from '@/components/quiz';
import { StructuredData } from '@/components/structured-data';
import { PageHead } from '@/components/ui';
import { pageMeta } from '@/lib/metadata';
import { countLabel, getPractice } from '@/lib/practice';

// No `dynamicParams = false`: after /api/revalidate, Next would answer 404 for these pages instead of building them again.
export const revalidate = 3600;
type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => getPractice().map(({ slug }) => ({ slug }));
const find = async (params: Props['params']) => {
  const { slug } = await params;
  return getPractice().find((p) => p.slug === slug) ?? notFound();
};

export async function generateMetadata({ params }: Props) {
  const p = await find(params);
  return pageMeta(`/practice/${p.slug}`, p.title, `${countLabel(p)}. ${p.about}`);
}

const crumbs = [{ href: '/practice', label: 'Practice' }];

export default async function PracticePage({ params }: Props) {
  const p = await find(params);
  const pages = getPractice();
  const next = pages[pages.findIndex((x) => x.slug === p.slug) + 1];
  const quiz = p.kind === 'Quizzes';
  const contents = (
    <ol>
      {p.items.map((i, n) => (
        <li key={n}><a href={`#p${n + 1}`} className="flex min-h-11 gap-2.5 py-2 leading-[1.5] hover:text-accent-dark lg:min-h-0"><span aria-hidden="true" className="num w-5 flex-none text-right text-muted-text">{n + 1}</span>{quiz ? `Question ${n + 1}` : i.title}</a></li>
      ))}
    </ol>
  );
  return (
    <>
      <StructuredData type="CollectionPage" path={`/practice/${p.slug}`} name={p.title} crumbs={crumbs} />
      <PageHead crumbs={crumbs} title={p.title}><p className="mt-2 max-w-[64ch] text-[15px] text-subtle">{p.about}</p></PageHead>
      <div className="wrap grid items-start gap-x-8 gap-y-5 pt-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:pt-7">
        <div className="grid min-w-0 gap-4 lg:sticky lg:top-0 lg:-mt-5 lg:max-h-screen lg:gap-6 lg:overflow-y-auto lg:py-5">
          <nav aria-label="Practice pages" className="min-w-0">
            <h2 className="mb-1.5 hidden text-sm font-semibold lg:block">{p.topic}</h2>
            <ul className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5 lg:mx-0 lg:grid lg:gap-0.5 lg:overflow-visible lg:p-0">
              {pages.filter((x) => x.topic === p.topic).map((x) => (
                <li key={x.slug} className="flex-none">
                  <Link href={`/practice/${x.slug}`} aria-current={x.slug === p.slug ? 'page' : undefined}
                    className="flex min-h-11 items-center whitespace-nowrap rounded-sm border border-line bg-surface px-3 text-sm font-medium leading-snug hover:border-control aria-[current]:border-accent-dark aria-[current]:bg-accent-dark aria-[current]:text-white lg:whitespace-normal lg:border-transparent lg:bg-transparent lg:py-1.5">
                    {x.title.replace(/ interview questions$/, '')}
                  </Link>
                </li>
              ))}
              <li className="flex-none"><Link href="/practice" className="flex min-h-11 items-center whitespace-nowrap px-3 font-medium text-accent-dark hover:underline">All topics</Link></li>
            </ul>
          </nav>
          <nav aria-label="On this page" className="min-w-0">
            <details className="panel px-4 lg:hidden"><summary className="flex min-h-11 cursor-pointer items-center font-semibold">Jump to a {quiz ? 'question' : 'section'}</summary><div className="pb-2">{contents}</div></details>
            <div className="hidden lg:block"><h2 className="mb-1 text-sm font-semibold">On this page</h2>{contents}</div>
          </nav>
        </div>
        <div className="min-w-0">
          <p className="mb-4 rounded-card border border-line bg-surface px-4 py-3 text-subtle">
            Study material, not questions reported from interviews. It was drafted with AI, and a person has not checked it yet.
            {p.checked && ` ${p.checked} Some import lines are left out.`}
          </p>
          <ol className="grid grid-cols-[minmax(0,1fr)] gap-4">
            {p.items.map((i, n) => (
              <li key={n} id={`p${n + 1}`} className="panel min-w-0 scroll-mt-3 p-4 sm:p-6">
                <h2 className="mb-3.5 max-w-[62ch] text-[17px] font-semibold leading-[1.5] tracking-tight text-pretty sm:text-lg"><span className="num mr-2 text-muted-text">{n + 1}.</span>{i.title}</h2>
                <Answer source={i.text} reviewed />
                {i.options.length > 0 && <Quiz options={i.options} label={`Answers to question ${n + 1}`} why={<Answer source={i.why} reviewed />} />}
              </li>
            ))}
          </ol>
          {next && <p className="mt-6"><Link href={`/practice/${next.slug}`} className="btn h-auto whitespace-normal border border-control bg-surface py-2 hover:border-ink">Next: {next.title}</Link></p>}
        </div>
      </div>
    </>
  );
}
