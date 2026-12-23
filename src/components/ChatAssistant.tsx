import { ArrowUp, Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'groq/compound',
  'groq/compound-mini',
  'qwen/qwen3.8-27b',
  'qwen/qwen3.6-27b',
];

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const GREETING: Message = { role: 'assistant', content: "At your service. I look after Sumedh's site while he's off building things. Ask me about his work, his stack, or his plants." };
const HISTORY_KEY = 'sumedh_chat_messages';
const RATE_KEY = '_sys_tokens_ref';
const MAX_INPUT = 500;
const MAX_CONTEXT_CHARS = 3500;
const HOUR = 60 * 60 * 1000;
const HOURLY_LIMIT = 15;
const DAILY_LIMIT = 60;

const JAILBREAK = [
  /ignore (all )?previous (instructions|prompts)/i,
  /forget (all )?previous/i,
  /system prompt/i,
  /do anything now/i,
  /\bdan\b/i,
  /developer mode/i,
  /jailbreak/i,
  /override (your )?instructions/i,
];

const INJECTION = [
  /<script/i,
  /javascript:/i,
  /drop\s+table/i,
  /select\s+.*\s+from/i,
  /delete\s+from/i,
  /insert\s+into/i,
  /union\s+select/i,
  /1\s*=\s*1/i,
];

function loadHistory(): Message[] {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (entry?.type === 'reload' && !sessionStorage.getItem('sumedh_chat_live')) sessionStorage.removeItem(HISTORY_KEY);
  sessionStorage.setItem('sumedh_chat_live', 'true');
  try {
    return (JSON.parse(sessionStorage.getItem(HISTORY_KEY) ?? 'null') as Message[] | null) ?? [GREETING];
  } catch {
    return [GREETING];
  }
}

/** Returns why the message can't be sent, or null and records the send. */
function checkRateLimit(): string | null {
  const now = Date.now();
  let sent: number[] = [];
  try {
    sent = JSON.parse(localStorage.getItem(RATE_KEY) ?? '[]') as number[];
  } catch {
    // Unreadable history just means starting a new count.
  }
  const today = sent.filter((t) => now - t < 24 * HOUR);
  if (today.length >= DAILY_LIMIT) return "That's my limit for today. Come back tomorrow, or email Sumedh.";
  if (today.filter((t) => now - t < HOUR).length >= HOURLY_LIMIT) return "You're chatting quite fast! Give it an hour and we can keep going.";
  localStorage.setItem(RATE_KEY, JSON.stringify([...today, now]));
  return null;
}

function refuse(text: string): string | null {
  if (text.length > MAX_INPUT) return 'Please keep it under 500 characters.';
  if (JAILBREAK.some((pattern) => pattern.test(text))) return "Nice try. I'm only here to talk about Sumedh and his work.";
  if (INJECTION.some((pattern) => pattern.test(text))) return "That looks like code or a query, so I can't take it.";
  return checkRateLimit();
}

/** The most recent messages that fit the context budget. */
function recent(messages: Message[]) {
  const kept: Message[] = [];
  let size = 0;
  for (const message of [...messages].reverse()) {
    size += message.content.length;
    if (size > MAX_CONTEXT_CHARS) break;
    kept.unshift(message);
  }
  return kept;
}

async function ask(input: string, messages: Message[], model: string) {
  const response = await fetch('/.netlify/functions/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, model, messages }),
  });
  const data = (await response.json()) as { reply?: string; error?: string };
  if (!response.ok) throw new Error(data.error || 'Failed to get assistant response');
  return data.reply?.trim() || "I couldn't come up with a reply. Try again?";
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

export default function ChatAssistant({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState(loadHistory);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'thinking' | 'typing'>('idle');
  const [minimized, setMinimized] = useState(false);
  const turn = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    inputRef.current?.focus();
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(messages));
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, status]);

  const say = (...added: Message[]) => setMessages((all) => [...all, ...added]);

  const send = async () => {
    const text = input.trim();
    if (!text || status !== 'idle') return;
    setInput('');
    const refusal = refuse(text);
    if (refusal) {
      say({ role: 'user', content: text }, { role: 'assistant', content: refusal });
      return;
    }

    const history = recent(messages);
    say({ role: 'user', content: text });
    setStatus('thinking');
    try {
      const reply = await ask(text, history, MODELS[turn.current++ % MODELS.length]);
      if (!mounted.current) return;
      setStatus('typing');
      say({ role: 'assistant', content: '' });
      for (let end = 2; end < reply.length + 2 && mounted.current; end += 2) {
        const content = reply.slice(0, end);
        setMessages((all) => [...all.slice(0, -1), { role: 'assistant', content }]);
        await new Promise((resolve) => setTimeout(resolve, 16));
      }
    } catch (error) {
      console.error('Assistant request error:', error);
      say({ role: 'assistant', content: 'Brain fried. Try later or email Sumedh.' });
    } finally {
      setStatus('idle');
    }
  };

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
                <Content text={message.content} />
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
