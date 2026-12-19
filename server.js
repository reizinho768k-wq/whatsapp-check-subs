
const http = require("http");

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = process.env.APIFY_ACTOR_ID || "v9gOrkuZaDDHlvY5v";

let cache = null;
let cacheTime = 0;

async function getFollowers() {
  if (!TOKEN) {
    throw new Error("Token da Apify não configurado.");
  }

  const url =
    `https://api.apify.com/v2/acts/${ACTOR_ID}/runs/last/dataset/items?clean=true`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${TOKEN}`
    }
  });

  if (!response.ok) {
    throw new Error("Erro Apify HTTP " + response.status);
  }

  const items = await response.json();

  const channel = items.find(item => {
    const name = String(
      item.channelName ||
      item.channel_name ||
      item.name ||
      ""
    );

    return name.toLowerCase().includes("jhx mods br");
  });

  if (!channel) {
    throw new Error("JHX MODS BR não encontrado nos resultados.");
  }

  const followers =
    channel.followers ??
    channel.followerCount ??
    channel.followersCount ??
    channel.follower_count;

  if (followers === undefined || !Number.isFinite(Number(followers))) {
    throw new Error("Campo de seguidores não encontrado.");
  }

  return {
    channel: "JHX MODS BR",
    followers: Number(followers),
    updatedAt: new Date().toISOString()
  };
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");

  if (pathname === "/") {
    res.end(JSON.stringify({
      status: "online",
      service: "JHX WhatsApp Monitor"
    }));
    return;
  }

  if (pathname === "/api/followers") {
    try {
      // Cache de 1 segundo para evitar consultas repetidas.
      if (!cache || Date.now() - cacheTime >= 1000) {
        cache = await getFollowers();
        cacheTime = Date.now();
      }

      res.end(JSON.stringify(cache));
    } catch (error) {
      res.writeHead(500);
      res.end(JSON.stringify({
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
  console.log("JHX Monitor iniciado na porta " + PORT);
});
