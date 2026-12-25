import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const pix = localFont({
  src: [
    { path: './fonts/pixelify-sans-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/pixelify-sans-latin-600-normal.woff2', weight: '600' },
    { path: './fonts/pixelify-sans-latin-700-normal.woff2', weight: '700' },
  ],
  variable: '--font-pix',
});
const body = localFont({
  src: [
    { path: './fonts/nunito-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/nunito-latin-700-normal.woff2', weight: '700' },
    { path: './fonts/nunito-latin-800-normal.woff2', weight: '800' },
  ],
  variable: '--font-body',
});

export const metadata: Metadata = {
  title: 'Lanternvale',
  description: 'Your real habits light the lanterns of a living pixel village.',
};
export const viewport: Viewport = { themeColor: '#2B1E3F', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${pix.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
