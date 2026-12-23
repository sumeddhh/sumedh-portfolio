import { ArrowUp, Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MAX_QUESTION } from '../content';
import { load, save } from '../lib/storage';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  /** Only shown here, never sent to the AI: greetings, errors and refused questions. */
  local?: boolean;
}

const GREETING: Message = {
  role: 'assistant',
  content: "At your service. I look after Sumedh's site while he's off building things. Ask me about his work, his stack, or his plants.",
  local: true,
};
const HISTORY_KEY = 'sumedh_chat_messages';
const LIVE_KEY = 'sumedh_chat_live';
const RATE_KEY = '_sys_tokens_ref';
const HOUR = 60 * 60 * 1000;
const HOURLY_LIMIT = 15;
const DAILY_LIMIT = 60;

/** Saves a request on the obvious ones. The assistant's own rules handle the rest. */
const JAILBREAK = [
  /ignore (all )?previous (instructions|prompts)/i,
  /forget (all )?previous/i,
  /system prompt/i,
  /do anything now/i,
  /developer mode/i,
  /jailbreak/i,
  /override (your )?instructions/i,
];

const parse = <T,>(json: string | null, fallback: T): T => {
  try {
    return (JSON.parse(json ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
};

function loadHistory(): Message[] {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const stale = entry?.type === 'reload' && !load('sessionStorage', LIVE_KEY);
  save('sessionStorage', LIVE_KEY, 'true');
  return stale ? [GREETING] : parse(load('sessionStorage', HISTORY_KEY), [GREETING]);
}

/** Returns why the message can't be sent, or null and records the send. */
function checkRateLimit(): string | null {
  const now = Date.now();
  const today = parse<number[]>(load('localStorage', RATE_KEY), []).filter((t) => now - t < 24 * HOUR);
  if (today.length >= DAILY_LIMIT) return "That's my limit for today. Come back tomorrow, or email Sumedh.";
  if (today.filter((t) => now - t < HOUR).length >= HOURLY_LIMIT) return "You're chatting quite fast! Give it an hour and we can keep going.";
  save('localStorage', RATE_KEY, JSON.stringify([...today, now]));
  return null;
}

function refuse(text: string): string | null {
  if (JAILBREAK.some((pattern) => pattern.test(text))) return "Nice try. I'm only here to talk about Sumedh and his work.";
  return checkRateLimit();
}

async function ask(input: string, messages: Message[]) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, messages: messages.filter((message) => !message.local) }),
  });
  if (!response.ok) throw new Error(`The chat server answered ${response.status}`);
  return ((await response.json()) as { reply: string }).reply;
}

/** Replies may contain [label](url) links. Only site paths, web and mail links are made clickable. */
function Content({ text }: { text: string }) {
  return text.split(/(\[[^\]]*\]\([^)]*\))/g).map((part, i) => {
    const link = part.match(/^\[([^\]]*)\]\(([^)]*)\)$/);
    if (!link) return part;
    if (!/^(\/(?!\/)|https?:\/\/|mailto:)/i.test(link[2])) return link[1];
    return <a key={i} href={link[2]} className="link">{link[1]}</a>;
  });
}

export default function ChatAssistant({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [messages, setMessages] = useState(loadHistory);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'thinking' | 'typing'>('idle');
  /** How much of the newest reply is showing while it types itself out. */
  const [typed, setTyped] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => save('sessionStorage', HISTORY_KEY, JSON.stringify(messages)), [messages]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, status, typed, minimized, open]);

  const say = (...added: Message[]) => setMessages((all) => [...all, ...added]);

  const send = async () => {
    const text = input.trim();
    if (!text || status !== 'idle') return;
    setInput('');
    const refusal = refuse(text);
    if (refusal) {
      say({ role: 'user', content: text, local: true }, { role: 'assistant', content: refusal, local: true });
      return;
    }

    say({ role: 'user', content: text });
    setStatus('thinking');
    try {
      const reply = await ask(text, messages);
      setTyped(0);
      setStatus('typing');
      say({ role: 'assistant', content: reply });
      for (let end = 2; end < reply.length; end += 2) {
        setTyped(end);
        await new Promise((resolve) => setTimeout(resolve, 16));
      }
    } catch (error) {
      console.error('Assistant request error:', error);
      say({ role: 'assistant', content: 'Brain fried. Try later or email Sumedh.', local: true });
    } finally {
      setStatus('idle');
    }
  };

  if (!open) return null;
  return (
    <section
      aria-label="Chat with Sumedh's assistant"
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="chat-panel fixed inset-x-3 bottom-3 z-50 flex max-h-[min(80svh,36rem)] flex-col overflow-hidden rounded-xl border border-line bg-page sm:left-auto sm:right-6 sm:bottom-6 sm:w-[25rem]"
    >
      <header className="flex items-center justify-between border-b border-line py-2 pl-5 pr-2">
        <h2 className="font-semibold">Sumedh's Assistant</h2>
        <div className="flex">
          <button type="button" className="icon-btn" onClick={() => setMinimized((value) => !value)} aria-expanded={!minimized} aria-label={minimized ? 'Expand chat' : 'Minimize chat'}>
            {minimized ? <Plus size={18} /> : <Minus size={18} />}
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close chat">
            <X size={18} />
          </button>
        </div>
      </header>

      {!minimized && (
        <>
          <div ref={listRef} role="log" aria-live="polite" className="flex min-h-[16rem] flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 py-5 text-base leading-relaxed">
            {messages.map((message, i) => (
              <p
                key={i}
                className={message.role === 'user' ? 'max-w-[85%] self-end whitespace-pre-wrap rounded-lg bg-surface px-4 py-2.5' : 'max-w-[92%] whitespace-pre-wrap'}
              >
                <Content text={status === 'typing' && i === messages.length - 1 ? message.content.slice(0, typed) : message.content} />
              </p>
            ))}
            {status === 'thinking' && <p className="text-muted">Thinking...</p>}
          </div>
          <form
            className="flex items-center gap-2 border-t border-line p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <input
              ref={inputRef}
              value={input}
              maxLength={MAX_QUESTION}
              onChange={(event) => setInput(event.target.value)}
              aria-label="Your question"
              placeholder="Ask a question..."
              className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base placeholder:text-muted focus-visible:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || status !== 'idle'}
              aria-label="Send"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-ink text-page transition-colors hover:bg-accent disabled:bg-surface disabled:text-muted"
            >
              <ArrowUp size={19} />
            </button>
          </form>
        </>
      )}
    </section>
  );
}
