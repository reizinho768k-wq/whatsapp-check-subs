
function findCount(obj) {
  if (!obj || typeof obj !== "object") return null;

  const keys = [
    "followers",
    "followerCount",
    "followersCount",
    "follower_count",
    "subscriberCount",
    "subscribers",
    "count"
  ];

  for (const key of keys) {
    const value = obj[key];

    if (
      value !== undefined &&
      value !== null &&
      Number.isFinite(Number(value))
    ) {
      return Number(value);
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
  const target = "0029vb8tg8d6rsq4xqia3n";

  function search(obj) {
    if (!obj || typeof obj !== "object") return null;

    if (Array.isArray(obj)) {
      for (const item of obj) {
        const result = search(item);
        if (result) return result;
      }
      return null;
    }

    const serialized = JSON.stringify(obj).toLowerCase();

    const matches =
      serialized.includes(target) ||
      serialized.includes("jhx mods br");

    if (matches) {
      const followers = findCount(obj);

      if (followers !== null) {
        return {
          channel: "JHX MODS BR",
          followers
        };
      }
    }

    for (const value of Object.values(obj)) {
      if (value && typeof value === "object") {
        const result = search(value);
        if (result) return result;
      }
    }

    return null;
  }

  return search(data);
}
