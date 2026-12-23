import { useCallback, useEffect, useState } from 'react';

export function useToast(ms = 2200) {
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), ms);
    return () => window.clearTimeout(timer);
  }, [message, ms]);

  const toast = (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-8 z-50 flex justify-center">
      {message && <p className="rounded-lg bg-ink px-5 py-2.5 text-[0.9375rem] font-medium text-page">{message}</p>}
    </div>
  );
  return { toast, show: useCallback((text: string) => setMessage(text), []) };
}
