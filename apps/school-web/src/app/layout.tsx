import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SuperVista School OS',
  description: 'Multi-tenant School Management SaaS workspace',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
