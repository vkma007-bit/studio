import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/header';
import { Toaster } from '@/components/ui/toaster';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { ThemeApplier } from '@/components/theme-applier';
import { IdleTimeoutHandler } from '@/components/idle-timeout-handler';

export const metadata: Metadata = {
  title: 'KLN campaign - Voter Management',
  description: 'Manage voter directories and campaign assignments efficiently.',
  manifest: '/manifest.json'
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=PT+Sans:wght@400;700&display=swap"
          rel="stylesheet"
        />
        <meta name="theme-color" content="#ffffff" />
      </head>
      <body className="font-body antialiased">
        <FirebaseClientProvider>
          <IdleTimeoutHandler>
            <ThemeApplier />
            <div className="relative flex min-h-screen w-full flex-col">
              <Header />
              <main className="flex-1">{children}</main>
            </div>
            <Toaster />
          </IdleTimeoutHandler>
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
