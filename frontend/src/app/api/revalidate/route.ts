import { timingSafeEqual } from 'node:crypto';
import { revalidatePath } from 'next/cache';

/** Called by the API after a publish, a hide or the nightly update. Every page is rebuilt on its next visit. */
export function POST(request: Request) {
  const expected = Buffer.from(process.env.INTERNAL_API_KEY ?? '');
  const given = Buffer.from(request.headers.get('x-internal-key') ?? '');
  if (!expected.length || expected.length !== given.length || !timingSafeEqual(expected, given)) return new Response(null, { status: 401 });
  revalidatePath('/', 'layout');
  return new Response(null, { status: 204 });
}
