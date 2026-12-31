export interface Crumb { href: string; label: string }

interface Page {
  type: 'WebPage' | 'CollectionPage';
  path: string;
  name: string;
  crumbs: Crumb[];
  /** ISO date of the last change people would notice. */
  modified?: string | null;
}

/** Describes a page to search engines. Not QAPage: visitors cannot post answers here, which that type requires. */
export function pageGraph({ type, path, name, crumbs, modified }: Page, site = process.env.SITE_URL ?? 'http://localhost:3000') {
  const url = (p: string) => new URL(p, site).toString();
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': type, '@id': url(path), url: url(path), name, inLanguage: 'en-IN',
        ...(modified && { dateModified: modified }),
        isPartOf: { '@type': 'WebSite', '@id': `${url('/')}#website`, name: 'Interview Hub', url: url('/') },
        breadcrumb: { '@id': `${url(path)}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList', '@id': `${url(path)}#breadcrumb`,
        itemListElement: [...crumbs, { href: path, label: name }].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: url(c.href) })),
      },
    ],
  };
}

/** Questions are written by the public. Escaping "<" stops one from closing the script tag and adding its own. */
export const toScript = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c');
