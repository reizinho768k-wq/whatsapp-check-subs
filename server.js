
const http = require("http");

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = process.env.APIFY_ACTOR_ID || "v9gOrkuZaDDHlvY5v";

const UPDATE_INTERVAL = 60 * 1000;

const CHANNELS = [
  "https://whatsapp.com/channel/0029Vb8TG8d6rsQ4XQia3N",
  "https://whatsapp.com/channel/0029VbC7FWcJENxsIOsndS15"
];

let cache = null;
let lastUpdate = null;
let refreshPromise = null;

function findCount(obj) {
  if (!obj || typeof obj !== "object") return null;

  const keys = [
    "followers",
    "followerCount",
    "followersCount",
    "follower_count",
    "subscriberCount"
  ];

  for (const key of keys) {
    if (obj[key] !== undefined) {
      const value = Number(obj[key]);

      if (Number.isFinite(value)) return value;
    }
  }

  for (const value of Object.values(obj)) {
    if (value && typeof value === "object") {
      const result = findCount(value);
      if (result !== null) return result;
    }
  }

  return null;
}

function findChannel(data) {
  if (!data || typeof data !== "object") return null;

  if (Array.isArray(data)) {
    for (const item of data) {
      const result = findChannel(item);
      if (result) return result;
    }
    return null;
  }

  const names = [
    data.channelName,
    data.channel_name,
    data.name,
    data.title
  ];

  const name = names.find(
    value => typeof value === "string"
  );

  if (name && name.toLowerCase().includes("jhx mods br")) {
    const followers = findCount(data);

    if (followers !== null) {
      return {
        channel: "JHX MODS BR",
        followers
      };
    }
  }

  for (const value of Object.values(data)) {
    if (value && typeof value === "object") {
      const result = findChannel(value);
      if (result) return result;
    }
  }

  return null;
}

async function collectFollowers() {
  if (!TOKEN) {
    throw new Error("Configure APIFY_TOKEN no Render.");
  }

  const url =
    `https://api.apify.com/v2/acts/${ACTOR_ID}/run-sync-get-dataset-items?clean=true&format=json&timeout=120`;

  const input = {
    channels: CHANNELS,
    monitorMode: "followers-change",
    monitoringMode: false,
    resetMonitoringState: false,
    useProxy: true,
    maxChannels: 100
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(130000)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Apify HTTP ${response.status}: ${errorText.slice(0, 300)}`
    );
  }

  const data = await response.json();

  const channel = findChannel(data);

  if (!channel) {
    throw new Error(
      "JHX MODS BR não encontrado no Dataset retornado pela Apify."
    );
  }

  return {
    channel: channel.channel,
    followers: channel.followers,
    updatedAt: new Date().toISOString()
  };
}

async function refreshFollowers() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const result = await collectFollowers();

      cache = result;
      lastUpdate = new Date();

      console.log(
        `[JHX] Atualizado: ${result.followers} seguidores`
      );

      return result;
    } catch (error) {
      console.error("[JHX] Erro:", error.message);

      if (cache) return cache;

      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

// Primeira coleta e atualizações automáticas a cada minuto.
refreshFollowers().catch(() => {});

setInterval(() => {
  refreshFollowers().catch(() => {});
}, UPDATE_INTERVAL);

const server = http.createServer(async (req, res) => {
  const pathname = new URL(
    req.url,
    "http://localhost"
  ).pathname;

  res.setHeader(
    "Content-Type",
    "application/json; charset=utf-8"
  );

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
    try {
      const result = cache || await refreshFollowers();

      return res.end(JSON.stringify({
        success: true,
        ...result,
        lastUpdate
      }));
    } catch (error) {
      res.writeHead(500);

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
  console.log(`JHX Monitor online na porta ${PORT}`);
});
