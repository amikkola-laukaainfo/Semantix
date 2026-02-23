import express from "express";
import { createServer as createViteServer } from "vite";
import axios from "axios";
import * as cheerio from "cheerio";
import fs from "fs";
import path from "path";
import cors from "cors";

const LOG_FILE = path.join(process.cwd(), "server.log");
function logToFile(msg: string) {
  const line = `${new Date().toISOString()} - ${msg}\n`;
  fs.appendFileSync(LOG_FILE, line);
  console.log(msg);
}

// Process handlers
process.on('uncaughtException', (err) => {
  logToFile(`UNCAUGHT EXCEPTION: ${err.stack || err.message}`);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('UNHANDLED REJECTION at:', promise, 'reason:', reason);
});

async function startServer() {
  logToFile("Starting custom server initialization...");
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  // Simple request logger
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
  });

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // API route for scraping
  app.post("/api/scrape", async (req, res) => {
    const requestId = Math.random().toString(36).substring(7);
    logToFile(`[${requestId}] POST /api/scrape - Start`);

    try {
      const { urls } = req.body;
      if (!urls || !Array.isArray(urls)) {
        logToFile(`[${requestId}] Error: Invalid URLs`);
        return res.status(400).json({ error: "URLs are required" });
      }

      const results = [];
      for (const url of urls) {
        if (!url || !url.startsWith('http')) continue;

        logToFile(`[${requestId}] Scraping: ${url}`);
        try {
          const response = await axios.get(url, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            },
            timeout: 20000,
            validateStatus: () => true
          });

          logToFile(`[${requestId}] Fetched ${url} - Status ${response.status}`);

          if (response.status >= 400) {
            results.push({ url, title: `Virhe ${response.status}`, content: `Palvelin palautti virheen ${response.status}` });
            continue;
          }

          const $ = cheerio.load(response.data);
          $('script, style, nav, footer, header, aside, iframe, noscript, svg').remove();

          const title = $('title').text().trim() || $('h1').first().text().trim() || url;
          let content = $('main').text() || $('article').text() || $('body').text();
          content = content.replace(/\s+/g, ' ').trim().slice(0, 30000);

          results.push({ url, title, content });
          logToFile(`[${requestId}] Success: ${title.slice(0, 30)}`);
        } catch (error: any) {
          logToFile(`[${requestId}] Error for ${url}: ${error.message}`);
          results.push({ url, title: "Virhe", content: `Haku epäonnistui: ${error.message}` });
        }
      }

      logToFile(`[${requestId}] Done. Sending ${results.length} results.`);
      res.json({ results });
    } catch (globalError: any) {
      logToFile(`[${requestId}] GLOBAL FATAL: ${globalError.stack || globalError.message}`);
      if (!res.headersSent) {
        res.status(500).json({ error: "Palvelinvirhe: " + globalError.message });
      }
    }
  });

  // Global Error Handler for Express
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("EXPRESS ERROR:", err);
    res.status(500).json({ error: "Kriittinen palvelinvirhe: " + err.message });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    console.log("Setting up Vite middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile("dist/index.html", { root: "." });
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
