import type { Metadata } from 'next';
import { JetBrains_Mono, Poppins } from 'next/font/google';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/components/auth-provider';
import { ContributeBand, Footer } from '@/components/footer';
import { Header } from '@/components/header';
import { getStats } from '@/lib/api';
import './globals.css';

const poppins = Poppins({ subsets: ['latin'], weight: ['300', '400', '500', '600', '700'], variable: '--font-poppins' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains' });

export async function generateMetadata(): Promise<Metadata> {
  const { sampleData } = await getStats();
  return {
    metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
    title: { default: 'Interview Hub', template: '%s | Interview Hub' },
    // Invented questions under real company names must never be indexed.
    ...(sampleData && { robots: { index: false, follow: false } }),
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { sampleData } = await getStats();
  return (
    <html lang="en-IN" className={`${poppins.variable} ${mono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="btn absolute top-2 left-2 z-10 -translate-y-20 bg-ink text-white focus:translate-y-0">Skip to content</a>
        {sampleData && (
          <p className="bg-ink py-1.5 text-xs text-white"><span className="wrap block">Sample data. These questions are invented for development and are not real interview reports.</span></p>
        )}
        <AuthProvider>
          <Header />
          <main id="main" className="flex-1 pb-12">{children}</main>
          <ContributeBand />
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
