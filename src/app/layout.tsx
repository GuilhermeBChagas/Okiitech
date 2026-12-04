import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Okiitech — Embalagens Sob Medida Gravadas a Laser',
  description:
    'Embalagens personalizadas em Papel Kraft, Papelão Micro-ondulado e MDF cortadas e gravadas a laser sob medida.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={jakarta.variable}>
      <body className="min-h-dvh bg-bg text-ink antialiased">
        {children}
        <Toaster richColors position="top-center" offset={76} closeButton />
      </body>
    </html>
  );
}
