import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import chat, { config as chatConfig } from './netlify/functions/chat';
import { POSTS } from './src/blog/posts';

const SITE = 'https://www.sumedhbajracharya.com.np';

const PAGES: Record<string, { title: string; description: string }> = {
  '/blog': { title: 'Blog', description: 'Notes on software engineering, product architecture and AI by Sumedh Bajracharya.' },
  '/clean': { title: 'Clean the glass', description: 'The water at home is hard, so my fish tank gets stains on the glass. Wipe them off, or swim around inside as one of the fish.' },
  ...Object.fromEntries(POSTS.map(({ slug, title, excerpt }) => [`/blog/${slug}`, { title, description: excerpt }])),
};

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** The home page's HTML with a page's own title, description and address. */
function describe(html: string, path: string) {
  const page = PAGES[path];
  if (!page) return html;
  const title = escape(`${page.title} | Sumedh Bajracharya`);
  const description = escape(page.description);
  return html
    .replace(/(<title>)[^<]*/, (_, tag) => tag + title)
    .replace(/(<meta\s+(?:property|name)="(?:og|twitter):title"\s+content=")[^"]*/g, (_, tag) => tag + title)
    .replace(/(<meta\s+(?:property|name)="(?:(?:og|twitter):)?description"\s+content=")[^"]*/g, (_, tag) => tag + description)
    .replace(/(<link rel="canonical" href="|<meta property="og:url" content=")[^"]*/g, (_, tag) => tag + SITE + path);
}

/** Search engines and link previews read the HTML before any script runs, so every page gets its own file. */
function pages(): Plugin {
  return {
    name: 'pages',
    enforce: 'post',
    transformIndexHtml: (html, { originalUrl }) => (originalUrl ? describe(html, originalUrl.replace(/\/?([?#].*)?$/, '')) : html),
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') throw new Error('index.html is missing from the build');
      for (const path of Object.keys(PAGES)) {
        this.emitFile({ type: 'asset', fileName: `${path.slice(1)}.html`, source: describe(String(index.source), path) });
      }
    },
  };
}

/** Runs the chat function in development, the way Netlify does on the live site. */
function chatFunction(): Plugin {
  return {
    name: 'chat-function',
    configureServer(server) {
      server.middlewares.use(chatConfig.path, async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = chunks.length ? Buffer.concat(chunks) : undefined;
        const response = await chat(new Request(`http://localhost${chatConfig.path}`, { method: req.method, body }));
        res.statusCode = response.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(await response.text());
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // The chat function reads its keys from process.env, which Vite doesn't fill from .env by itself.
  const env = loadEnv(mode, process.cwd(), ['GROQ_', 'TAVILY_', 'VITE_']);
  for (const [name, value] of Object.entries(env)) process.env[name] ??= value;

  return { plugins: [chatFunction(), pages(), react()] };
});
