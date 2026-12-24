# sumedh-portfolio

My portfolio and blog: https://www.sumedhbajracharya.com.np/

A planted aquarium gets built as you scroll the home page. It's drawn with plain three.js and driven by one GSAP timeline.

## Run it

```bash
npm install
npm run dev
```

The AI chat needs a `.env` with `GROQ_API_KEY`, and `TAVILY_API_KEY` if it should be able to search the web. Everything else runs without it.

## Where things are

- `src/content.ts`: all the text for work, stack and experience. The AI assistant reads it too
- `src/sections`: the home page, one file per section
- `src/aquarium`: the tank. `story.ts` holds what it looks like in each section, `timeline.ts` ties that to scroll
- `src/blog`: blog list and article page. The posts are Markdown in `posts.ts`
- `src/clean`: the page at `/clean`. Wiping the glass is plain 2D canvas, swimming around as a fish uses the tank from `src/aquarium`
- `netlify/functions`: the AI chat
- `public/aquarium`: still images of the tank, for browsers without WebGL and for `/clean`
