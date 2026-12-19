
const http = require("http");

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = process.env.APIFY_ACTOR_ID || "v9gOrkuZaDDHlvY5v";

const CHANNEL_NAME = "JHX MODS BR";

let cache = null;
let cacheTime = 0;
let pending = null;

async function getFollowers() {
  if (!TOKEN) {
    throw new Error("APIFY_TOKEN não configurado.");
  }

  const url =
    `https://api.apify.com/v2/actors/${encodeURIComponent(ACTOR_ID)}/runs/last/log`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "text/plain"
    }
  });

  if (!response.ok) {
    throw new Error("Apify HTTP " + response.status);
  }

  const log = await response.text();

  const escaped = CHANNEL_NAME.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

  const regex = new RegExp(
    `"${escaped}"\\s*\\([^)]*\\)\\s*-\\s*([\\d,]+)\\s+followers`,
    "i"
  );

  const match = log.match(regex);

  if (!match) {
    throw new Error(
      "Canal não encontrado no Log da última execução. Execute o Actor novamente."
    );
  }

  return {
    channel: CHANNEL_NAME,
    followers: Number(match[1].replace(/,/g, "")),
    updatedAt: new Date().toISOString()
  };
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(
    req.url,
    "http://localhost"
  ).pathname;

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (pathname === "/") {
    return res.end(JSON.stringify({
      status: "online",
      service: "JHX WhatsApp Monitor"
    }));
  }

  if (pathname === "/api/followers") {
    try {
      if (!cache || Date.now() - cacheTime >= 1000) {
        if (!pending) {
          pending = getFollowers();
        }

        try {
          cache = await pending;
          cacheTime = Date.now();
        } finally {
          pending = null;
        }
      }

      return res.end(JSON.stringify({
        success: true,
        ...cache
      }));

    } catch (error) {
      res.writeHead(502);
      return res.end(JSON.stringify({
        success: false,
        error: error.message
      }));
    }
  }

  res.writeHead(404);
  res.end(JSON.stringify({
    error: "Rota não encontrada"
  }));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("JHX WhatsApp Monitor iniciado na porta " + PORT);
});
