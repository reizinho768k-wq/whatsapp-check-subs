
const http = require("http");

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = process.env.APIFY_ACTOR_ID || "v9gOrkuZaDDHlvY5v";

const CHANNEL_NAME = "JHX MODS BR";

let lastData = null;

async function getFollowers() {
  if (!TOKEN) {
    throw new Error("APIFY_TOKEN não configurado.");
  }

  const url =
    `https://api.apify.com/v2/acts/${ACTOR_ID}/runs/last/dataset/items?clean=true`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${TOKEN}`
    }
  });

  if (!response.ok) {
    throw new Error("Erro Apify: HTTP " + response.status);
  }

  const data = await response.json();

  const channel = data.find(item => {
    const name = item.channelName ||
                 item.channel_name ||
                 item.name ||
                 "";

    return name.toLowerCase().includes(
      CHANNEL_NAME.toLowerCase()
    );
  });

  if (!channel) {
    throw new Error("Canal não encontrado no Dataset.");
  }

  const followers =
    channel.followers ??
    channel.followerCount ??
    channel.followersCount ??
    channel.follower_count;

  if (followers === undefined) {
    throw new Error("Campo de seguidores não encontrado.");
  }

  lastData = {
    channel: CHANNEL_NAME,
    followers: Number(followers),
    updatedAt: new Date().toISOString()
  };

  return lastData;
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json");

  if (req.url === "/") {
    res.end(JSON.stringify({
      status: "online",
      service: "JHX WhatsApp Monitor"
    }));
    return;
  }

  if (req.url === "/api/followers") {
    try {
      const result = await getFollowers();
      res.end(JSON.stringify(result));
    } catch (error) {
      res.writeHead(500);
      res.end(JSON.stringify({
        error: error.message,
        lastData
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
