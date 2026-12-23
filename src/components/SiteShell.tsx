import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { onOpenChat } from '../lib/chat';
import { load, save } from '../lib/storage';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

const ChatAssistant = lazy(() => import('./ChatAssistant'));

// The chat survives moving between pages, but a refresh starts clean.
const CHAT_OPEN = 'sumedh_chat_open';
const wasOpen = () => {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return entry?.type !== 'reload' && load('sessionStorage', CHAT_OPEN) === 'true';
};

export function SiteShell({ children }: { children: ReactNode }) {
  const [chat, setChat] = useState<'unused' | 'open' | 'closed'>(() => (wasOpen() ? 'open' : 'unused'));

  useEffect(() => onOpenChat(() => setChat('open')), []);
  useEffect(() => save('sessionStorage', CHAT_OPEN, String(chat === 'open')), [chat]);

  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
      {/* Stays mounted once used, so closing it doesn't lose a reply that is on its way. */}
      {chat !== 'unused' && (
        <Suspense fallback={null}>
          <ChatAssistant open={chat === 'open'} onClose={() => setChat('closed')} />
        </Suspense>
      )}
    </>
  );
}
