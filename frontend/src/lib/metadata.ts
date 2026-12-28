import type { Metadata } from 'next';

export function pageMeta(path: string, title: string, description: string): Metadata {
  return {
    title, description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: 'Interview Hub', locale: 'en_IN', type: 'website' },
  };
}
