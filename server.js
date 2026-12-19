
const http = require("http");

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = process.env.APIFY_ACTOR_ID || "v9gOrkuZaDDHlvY5v";

const CHANNEL_NAME = "JHX MODS BR";
const CHANNEL_URL = process.env.WHATSAPP_CHANNEL_URL || "";

let cache = null;
let cacheTime = 0;
let pendingRequest = null;

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\/+$/, "");
}

async function getFollowers() {
  if (!TOKEN) {
    throw new Error("APIFY_TOKEN não configurado.");
  }

  const url =
    `https://api.apify.com/v2/actors/${encodeURIComponent(ACTOR_ID)}/runs/last/dataset/items?format=json&clean=true`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error("Apify HTTP " + response.status);
  }

  const items = await response.json();

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error(
      "Dataset vazio. Execute novamente o Actor com monitoringMode false."
    );
  }

  const validItems = items.filter(item =>
    item &&
    Number.isFinite(Number(item.followers)) &&
    item.status !== "no-change" &&
    item.status !== "first-check"
  );

  const targetUrl = normalize(CHANNEL_URL);
  const targetName = normalize(CHANNEL_NAME);

  let channel = validItems.find(item => {
    const name = normalize(item.channelName);
    const link = normalize(item.channelUrl);

    if (targetUrl && link === targetUrl) {
      return true;
    }

    return name === targetName;
  });

  if (!channel) {
    const statuses = items.map(item =>
      item.status || "sem status"
    );

    throw new Error(
      "Canal não encontrado nos dados desta execução. " +
      "Status encontrados: " + statuses.join(", ") +
      ". Verifique monitoringMode e execute novamente."
    );
  }

  return {
    channel: channel.channelName || CHANNEL_NAME,
    followers: Number(channel.followers),
    channelUrl: channel.channelUrl || "",
    updatedAt: channel.scrapedAt || new Date().toISOString()
  };
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(
    req.url,
    "http://localhost"
  ).pathname;

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method !== "GET") {
    res.writeHead(405);
    res.end(JSON.stringify({ error: "Método não permitido" }));
    return;
  }

  if (pathname === "/") {
    res.end(JSON.stringify({
      status: "online",
      service: "JHX WhatsApp Monitor"
    }));
    return;
  }

  if (pathname === "/api/followers") {
    try {
      if (!cache || Date.now() - cacheTime >= 1000) {
        if (!pendingRequest) {
          pendingRequest = getFollowers();
        }

        try {
          cache = await pendingRequest;
          cacheTime = Date.now();
        } finally {
          pendingRequest = null;
        }
      }

      res.end(JSON.stringify({
        success: true,
        ...cache
      }));

    } catch (error) {
      res.writeHead(502);
      res.end(JSON.stringify({
        success: false,
        error: error.message
      }));
    }

    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({
    error: "Rota não encontrada"
  }));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("JHX WhatsApp Monitor iniciado na porta " + PORT);
});
