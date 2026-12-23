import { supabase } from '../lib/supabase';

export interface Post {
  /** Only posts stored in the database have one. */
  id?: number;
  title: string;
  slug: string;
  content: string;
  date: string;
  category: string;
  read_time: string;
  image?: string;
  excerpt?: string;
}

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\w ]+/g, '')
    .replace(/ +/g, '-');

const summary = (post: Post, length: number) => post.content.replace(/[#*`]/g, '').slice(0, length).trim();
export const excerptOf = (post: Post, length = 150) => post.excerpt || `${summary(post, length)}...`;

export const BUILT_IN: Post[] = [
  {
    slug: 'software-development-nepal',
    title: 'Software Development in Nepal: What Has Changed and How to Hire',
    excerpt: 'How tech in Nepal is moving from simple outsourcing to real product work.',
    date: 'Feb 18, 2026',
    read_time: '2 Min Read',
    category: 'Editorial Insight',
    content: `## What has changed

A lot of software work in Nepal used to be simple outsourcing and routine maintenance. Over the last decade, teams here have moved on to cloud architecture, scalable platforms and projects with people spread around the world.

Younger engineers are a big part of that. So are better remote work habits, and a market that cares more about product thinking than it used to. If you're hiring, Kathmandu gets you good work at a reasonable cost.

## What teams use

### Frontend: React & Next.js

Still the strongest pick here for products that need to be fast and show up in search.

### Backend: Node.js & Go

Widely used for microservices, busy APIs and data-heavy systems for clients abroad.

### Mobile: Flutter & React Native

Startups like these because one codebase lets them test an idea on both platforms quickly.

### Data & cloud: AWS & PostgreSQL

Local teams run cloud pipelines and relational databases in production.

## What to look for when you hire

Don't hire from a checklist of frameworks. How someone thinks about the product, communicates and adapts will tell you more about their long-term work than deep knowledge of one narrow area.

### They can explain tradeoffs

Ask why they picked one approach over another. Strong engineers can explain that clearly.

### They communicate and own their work

Remote work needs people who send updates without being asked and finish what they take on.

### They can switch gears

The best people move comfortably between UX, code, infrastructure and deployment.

## SaaS and AI

Generative AI used to be a novelty. Now it's part of how the work gets done. More teams in Nepal use it to move faster, and keep their own time for architecture and product decisions.

Two things worth watching: AI automation, and SaaS for niche industries.`,
  },
  {
    slug: 'ai-guardrails-on-frontend',
    title: 'AI Guardrails on the Frontend',
    excerpt: 'How the frontend can sanitize inputs, check LLM responses and make AI features safer to use.',
    date: 'March 21, 2026',
    read_time: '2 Min Read',
    category: 'AI & Security',
    content: `## Why the frontend matters

Once you add an LLM to a web app, the frontend does more than show data. It's where people write prompts and run AI workflows. That brings new risks: prompt injection, data poisoning and a UI that doesn't behave the same way twice.

Much of the work on AI security happens in the backend. But the frontend is often where people talk to the AI and see what it says, so it needs its own checks. Sanitize the input, validate the response and isolate anything risky.

## Check the input

Catch prompt injection early. Look for common injection patterns, like "Ignore previous instructions", and block them before they reach the model.

Treat this as a first filter only: anyone can skip the browser and call your API directly, so run the same checks on the server too. Pattern matching won't catch everything either.

## Three things to do on the client

### Clean up the prompt

Never send raw user input to an LLM. Validate its structure first, and sanitize it to remove attempts to inject system instructions.

### Validate the response

An LLM can answer the same question differently each time, but your UI still has to be predictable. Check responses against a schema on the client, with something like Zod, before you render them.

### Sandbox what the AI writes

Run LLM-generated code or suggestions in a restricted, sandboxed environment. If you render UI from AI output, put it in a sandboxed iframe. Shadow DOM only isolates styles and markup, so it won't stop a script.

## Plan for bad responses

The hardest part for frontend engineers right now is keeping things predictable for users when the data behind the screen isn't. Guardrails close some of that gap.

Always have a fallback UI. If a response fails validation, because of malformed JSON or the wrong schema for example, show something simpler instead of breaking the app.`,
  },
];

// Without a limit, an unreachable database leaves the reader on a loading screen.
const timeout = () => AbortSignal.timeout(6000);

export async function fetchPosts(): Promise<Post[]> {
  const { data, error } = await supabase.from('blogs').select('*').order('id', { ascending: false }).abortSignal(timeout());
  return error || !data ? BUILT_IN : [...(data as Post[]), ...BUILT_IN];
}

export async function fetchPost(slug: string): Promise<Post | null> {
  const { data, error } = await supabase.from('blogs').select('*').eq('slug', slug).abortSignal(timeout()).single();
  return error || !data ? null : (data as Post);
}

type AdminRequest =
  | { action: 'verify' }
  | { action: 'insert'; blogData: Omit<Post, 'id'> }
  | { action: 'update'; id: number; blogData: Omit<Post, 'id'> }
  | { action: 'delete'; id: number };

export async function blogAdmin(password: string, request: AdminRequest) {
  const response = await fetch('/.netlify/functions/blog-admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-dev-password': password },
    body: JSON.stringify(request),
  });
  const result = (await response.json()) as { data?: Post[]; error?: string };
  if (!response.ok) throw new Error(result.error || 'Unknown error');
  return result.data ?? [];
}
