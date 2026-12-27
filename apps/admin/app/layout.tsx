import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Gás Express Angola | Administração',
  description: 'Painel administrativo do marketplace',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt">
      <body>{children}</body>
    </html>
  );
}
