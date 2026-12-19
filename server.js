const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

// Configure these in Render > Environment.
// Never put the Apify token in the Android app.
const APIFY_TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = process.env.APIFY_ACTOR_ID || "v9gOrkuZaDDHlvY5v";
const CHANNEL_MATCH = (process.env.CHANNEL_MATCH || "JHX MODS BR").toLowerCase();

let cached = null;
let cachedAt = 0;
const CACHE_MS = 1000;

function findChannelRecord(value, depth = 0) {
  if (depth > 8 || value == null) return null;

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findChannelRecord(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  if (typeof value !== "object") return null;

  const nameKeys = ["channelName", "channel_name", "name", "title"];
  const countKeys = [
    "followers", "followerCount", "followersCount",
    "follower_count", "subscribers", "subscriberCount",
    "members", "memberCount"
  ];

  let name = null;
  for (const key of nameKeys) {
    if (typeof value[key] === "string") {
      name = value[key];
      break;
    }
  }

  if (name && name.toLowerCase().includes(CHANNEL_MATCH)) {
    for (const key of countKeys) {
      const raw = value[key];
      const number = typeof raw === "number" ? raw :
        (typeof raw === "string" ? Number(raw.replace(/[.,\s]/g, "")) : NaN);
      if (Number.isFinite(number)) {
        return { channel: name, followers: number };
      }
    }
  }

  for (const child of Object.values(value)) {
    const found = findChannelRecord(child, depth + 1);
    if (found) return found;
  }
  return null;
}

app.get("/", (_req, res) => {
  res.json({
    service: "JHX WhatsApp Monitor",
    status: "online",
    endpoint: "/api/followers"
  });
});

app.get("/api/followers", async (_req, res) => {
  try {
    if (!APIFY_TOKEN) {
      return res.status(500).json({ error: "APIFY_TOKEN não configurado no Render." });
    }

    if (cached && Date.now() - cachedAt < CACHE_MS) {
      return res.json(cached);
    }

    const url =
      `https://api.apify.com/v2/acts/${encodeURIComponent(ACTOR_ID)}` +
      `/runs/last/dataset/items?clean=true&format=json`;

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${APIFY_TOKEN}` }
    });

    if (!response.ok) {
      const detail = await response.text();
      return res.status(response.status).json({
        error: "Falha ao consultar a Apify.",
        detail: detail.slice(0, 500)
      });
    }

    const items = await response.json();
    const record = findChannelRecord(items);

    if (!record) {
      return res.status(422).json({
        error: "Não consegui identificar o campo de seguidores no resultado.",
        hint: "Confira /api/debug para ver o JSON retornado pela Apify.",
        channelExpected: "JHX MODS BR"
      });
    }

    cached = {
      channel: record.channel,
      followers: record.followers,
      updatedAt: new Date().toISOString()
    };
    cachedAt = Date.now();

    res.set("Cache-Control", "no-store");
    return res.json(cached);
  } catch (error) {
    return res.status(500).json({ error: "Erro interno.", detail: error.message });
  }
});

// Temporary diagnostic endpoint: remove or protect after integration.
app.get("/api/debug", async (_req, res) => {
  try {
    if (!APIFY_TOKEN) {
      return res.status(500).json({ error: "APIFY_TOKEN não configurado." });
    }
    const url =
      `https://api.apify.com/v2/acts/${encodeURIComponent(ACTOR_ID)}` +
      `/runs/last/dataset/items?clean=true&format=json`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${APIFY_TOKEN}` }
    });
    const body = await response.text();
    res.status(response.status).type("application/json").send(body);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`JHX WhatsApp Monitor listening on ${PORT}`);
});
