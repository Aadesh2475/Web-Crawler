import type { Metadata } from 'next';
import './globals.css';
import '@copilotkit/react-ui/styles.css';
import AuthProvider from '@/components/AuthProvider';
import CopilotKitProvider from '@/components/CopilotKitProvider';

export const metadata: Metadata = {
  title: 'WebMining — AI Web Scraping Intelligence',
  description: 'Real-time AI-powered web scraping, semantic search, and knowledge-base querying across multiple topics.',
  keywords: ['web scraping', 'AI', 'news', 'machine learning', 'RAG', 'knowledge base'],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Geist + Geist Mono — Emil Kowalski pairing for dev tools */}
        <link
          href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700;800&family=Geist+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>
          <CopilotKitProvider>
            {children}
          </CopilotKitProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
