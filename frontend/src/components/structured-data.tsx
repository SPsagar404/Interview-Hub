import { pageGraph, toScript } from '@/lib/structured-data';

export function StructuredData(props: Parameters<typeof pageGraph>[0]) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toScript(pageGraph(props)) }} />;
}
