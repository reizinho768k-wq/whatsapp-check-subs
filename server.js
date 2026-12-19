
const http = require("http");

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = process.env.APIFY_ACTOR_ID || "v9gOrkuZaDDHlvY5v";

const UPDATE_INTERVAL = 60 * 1000;

const CHANNEL_URL = "https://whatsapp.com/channel/0029Vb8TG8d6rsQ4XQia3N";

let cache = null;
let lastUpdate = null;
let refreshing = false;

async function collectFollowers() {
  if (!TOKEN) {
    throw new Error("APIFY_TOKEN não configurado no Render.");
  }

  const url = `https://api.apify.com/v2/acts/${ACTOR_ID}/run-sync-get-dataset-items?clean=true&format=json&timeout=120`;

  const input = {
    channels: [CHANNEL_URL],
    monitorMode: "followers-change",
    monitoringMode: false,
    resetMonitoringState: false,
    useProxy: true,
    maxChannels: 100
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(130000)
  });

  if (!response.ok) {
    throw new Error(`Apify HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }

  const data = await response.json();

  console.log("[APIFY DATASET]", JSON.stringify(data));

  const rows = Array.isArray(data) ? data : [data];

  for (const row of rows) {
    if (!row || typeof row !== "object") continue;

    const content = JSON.stringify(row).toLowerCase();

    const isJHX =
      content.includes("0029vb8tg8d6rsq4xqia3n") ||
      content.includes("jhx mods br");

    if (!isJHX) continue;

    const followers = findFollowers(row);

    if (followers !== null) {
      return {
        channel: "JHX MODS BR",
        followers,
        updatedAt: new Date().toISOString()
      };
    }
  }

  throw new Error("Canal não encontrado ou campo de seguidores não identificado. Consulte os logs do Render.");
}

function findFollowers(obj) {
  if (!obj || typeof obj !== "object") return null;

  const keys = [
    "followers",
    "followerCount",
    "followersCount",
    "follower_count",
    "subscribers",
    "subscriberCount",
    "memberCount",
    "members",
    "count"
  ];

  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null) {
      const value = Number(obj[key]);

      if (Number.isFinite(value) && value >= 0) {
        return value;
      }
    }
  }

  for (const value of Object.values(obj)) {
    if (value && typeof value === "object") {
      const result = findFollowers(value);
      if (result !== null) return result;
    }
  }

  return null;
}

async function updateCache() {
  if (refreshing) return;

  refreshing = true;

  try {
    const result = await collectFollowers();

    cache = result;
    lastUpdate = new Date();

    console.log("[JHX] Seguidores atualizados:", result.followers);
  } catch (error) {
    console.error("[JHX ERRO]", error.message);
  } finally {
    refreshing = false;
  }
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;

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
      service: "JHX WhatsApp Monitor",
      automaticUpdate: "60 seconds",
      lastUpdate
    }));
  }

  if (pathname === "/api/followers") {
    if (cache) {
      return res.end(JSON.stringify({
        success: true,
        ...cache,
        lastUpdate
      }));
    }

    res.writeHead(503);

    return res.end(JSON.stringify({
      success: false,
      error: "Aguardando primeira coleta da Apify."
    }));
  }

  res.writeHead(404);
  res.end(JSON.stringify({
    error: "Rota não encontrada"
  }));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("JHX Monitor online na porta " + PORT);

  updateCache();
  setInterval(updateCache, UPDATE_INTERVAL);
});
