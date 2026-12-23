# sumedh-portfolio

My portfolio and blog: https://www.sumedhbajracharya.com.np/

A planted aquarium gets built as you scroll the home page. It's drawn with plain three.js and driven by one GSAP timeline.

## Run it

```bash
npm install
npm run dev
```

Needs a `.env` with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `TAVILY_API_KEY` and `BLOG_ADMIN_PASSWORD` (your own choice, for the blog editor). Without them the site still runs, but the AI chat, database posts and blog editor won't.

## Where things are

- `src/content.ts`: all the text for work, stack and experience
- `src/sections`: the home page, one file per section
- `src/aquarium`: the tank. `story.ts` holds what it looks like in each section, `timeline.ts` ties that to scroll
- `src/blog`: blog list, article page and editor. The built-in posts are Markdown in `posts.ts`
- `netlify/functions`: the AI chat and blog admin endpoints
- `public/aquarium`: still images of the tank, for browsers without WebGL
