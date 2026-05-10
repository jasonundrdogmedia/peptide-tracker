import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Peptide Tracker',
  description: 'Personal peptide protocol tracker',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, background: '#1a1d21' }}>{children}</body>
    </html>
  );
}
