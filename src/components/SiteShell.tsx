import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { onOpenChat } from '../lib/chat';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

const ChatAssistant = lazy(() => import('./ChatAssistant'));

// The chat survives moving between pages, but a refresh starts clean.
const CHAT_OPEN = 'sumedh_chat_open';
const wasOpen = () => {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (entry?.type === 'reload') sessionStorage.removeItem(CHAT_OPEN);
  return sessionStorage.getItem(CHAT_OPEN) === 'true';
};

export function SiteShell({ children }: { children: ReactNode }) {
  const [chatOpen, setChatOpen] = useState(wasOpen);

  useEffect(() => onOpenChat(() => setChatOpen(true)), []);
  useEffect(() => sessionStorage.setItem(CHAT_OPEN, String(chatOpen)), [chatOpen]);

  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
      {chatOpen && (
        <Suspense fallback={null}>
          <ChatAssistant onClose={() => setChatOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
