import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin } from "vite"
import { handler as chatHandler } from "./netlify/functions/chat"
import { handler as blogAdminHandler } from "./netlify/functions/blog-admin"

function netlifyFunctionsDevMiddleware(): Plugin {
  return {
    name: "netlify-functions-dev-middleware",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/.netlify/functions/chat", async (req, res) => {
        try {
          const chunks: Uint8Array[] = []
          for await (const chunk of req) {
            if (typeof chunk === "string") {
              chunks.push(Buffer.from(chunk))
            } else {
              chunks.push(chunk)
            }
          }

          const body = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8")
          const result = await chatHandler({
            httpMethod: req.method,
            body: body || undefined,
          })

          res.statusCode = result.statusCode ?? 200
          const headers = result.headers ?? { "Content-Type": "application/json" }
          Object.entries(headers).forEach(([key, value]) => {
            if (value !== undefined) {
              res.setHeader(key, value)
            }
          })
          res.end(result.body ?? "")
        } catch (error) {
          console.error("Local chat middleware error:", error)
          res.statusCode = 500
          res.setHeader("Content-Type", "application/json")
          res.end(JSON.stringify({ error: "Local middleware error" }))
        }
      })

      server.middlewares.use("/.netlify/functions/blog-admin", async (req, res) => {
        try {
          const chunks: Uint8Array[] = []
          for await (const chunk of req) {
            if (typeof chunk === "string") {
              chunks.push(Buffer.from(chunk))
            } else {
              chunks.push(chunk)
            }
          }

          const body = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8")
          const result = await blogAdminHandler({
            httpMethod: req.method,
            headers: req.headers as Record<string, string>,
            body: body || undefined,
          })

          res.statusCode = result.statusCode ?? 200
          const headers = result.headers ?? { "Content-Type": "application/json" }
          Object.entries(headers).forEach(([key, value]) => {
            if (value !== undefined) {
              res.setHeader(key, value)
            }
          })
          res.end(result.body ?? "")
        } catch (error) {
          console.error("Local blog-admin middleware error:", error)
          res.statusCode = 500
          res.setHeader("Content-Type", "application/json")
          res.end(JSON.stringify({ error: "Local middleware error" }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "")

  // Make server-side middleware able to read local .env values.
  // Assigning undefined would store the text "undefined", so skip anything that isn't set.
  const serverEnv = {
    GROQ_API_KEY: env.GROQ_API_KEY ?? env.VITE_GROQ_API_KEY,
    TAVILY_API_KEY: env.TAVILY_API_KEY ?? env.VITE_TAVILY_KEY,
    VITE_SUPABASE_URL: env.VITE_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
    BLOG_ADMIN_PASSWORD: env.BLOG_ADMIN_PASSWORD,
  }
  for (const [name, value] of Object.entries(serverEnv)) {
    if (value) process.env[name] ??= value
  }

  return {
    base: '/',
    plugins: [netlifyFunctionsDevMiddleware(), react()],
  }
});
