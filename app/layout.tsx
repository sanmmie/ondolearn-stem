import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B2A4A',
};

export const metadata: Metadata = {
  title: 'OndoLearn STEM Voice Tutor',
  description: 'A voice-first STEM tutor for Ondo State secondary schools.',
  openGraph: {
    title: 'OndoLearn STEM Voice Tutor',
    description: 'Speak. Understand. Master STEM.',
    type: 'website',
  },
  other: {
    'color-scheme': 'dark light',
  },
  icons: {
    icon: '/ondolearn-mark.svg',
    shortcut: '/ondolearn-mark.svg',
    apple: '/ondolearn-mark.svg',
  },
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-NG" suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#0B2A4A" />
      </head>
      <body className="bg-terminal-bg text-terminal-text antialiased font-sans">
        {/* Skip-to-content link for keyboard users (WCAG 2.4.1). */}
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <ThemeProvider>
          <main id="main-content" className="flex-1 min-h-screen w-full">
            {children}
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}