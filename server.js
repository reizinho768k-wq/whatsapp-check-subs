
const http = require("http");

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = process.env.APIFY_ACTOR_ID || "v9gOrkuZaDDHlvY5v";

const CHANNEL_ID = "0029Vb8TG8d6rsQq4XOiIa3N";
const UPDATE_INTERVAL = 60 * 1000;

let cache = null;
let lastError = null;
let updating = false;

async function updateFollowers() {
  if (updating) return;
  updating = true;

  try {
    if (!TOKEN) {
      throw new Error("APIFY_TOKEN não configurado no Render.");
    }

    const url =
      `https://api.apify.com/v2/acts/${encodeURIComponent(ACTOR_ID)}/runs/last/dataset/items?clean=true&format=json`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${TOKEN}`
      }
    });

    if (!response.ok) {
      throw new Error(`Erro da Apify: HTTP ${response.status}`);
    }

    const items = await response.json();

    const channel = items.find(item =>
      String(item.channelId || "").trim() === CHANNEL_ID
    );

    if (!channel) {
      throw new Error("Canal JHX MODS BR não encontrado no último Dataset.");
    }

    const followers = Number(channel.followers);

    if (!Number.isFinite(followers)) {
      throw new Error("Número de seguidores inválido.");
    }

    cache = {
      channel: "JHX MODS BR",
      followers,
      channelId: CHANNEL_ID,
      updatedAt: channel.scrapedAt || new Date().toISOString()
    };

    lastError = null;
    console.log("Seguidores atualizados:", followers);

  } catch (error) {
    lastError = error.message;
    console.error("Erro ao atualizar:", error.message);
  } finally {
    updating = false;
  }
}

// Primeira consulta e atualizações a cada minuto.
updateFollowers();
setInterval(updateFollowers, UPDATE_INTERVAL);

const server = http.createServer((req, res) => {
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
    if (!cache) {
      res.writeHead(503);
      res.end(JSON.stringify({
        error: lastError || "Aguardando primeira coleta da Apify."
      }));
      return;
    }

    res.end(JSON.stringify(cache));
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({
    error: "Rota não encontrada."
  }));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("JHX WhatsApp Monitor iniciado na porta " + PORT);
});
