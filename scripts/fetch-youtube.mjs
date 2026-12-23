
import { readFile, writeFile, mkdir } from "node:fs/promises";

const CHANNEL_ID = "UC9wL9cQTwcktGX3ntux3fFg";
const FILTER = /type\s*beat|typebeat|prod/i;
const OUT = "public/data/beats.json";

function dec(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

async function fetchBeats() {
  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`YouTube RSS : erreur HTTP ${res.status}`);
  }

  const xml = await res.text();

  const fresh = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
    .map(match => {
      const entry = match[1];

      const id = entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/);
      const title = entry.match(/<title>(.*?)<\/title>/);
      const published = entry.match(/<published>(.*?)<\/published>/);

      if (!id || !title || !published) return null;

      return {
        id: id[1],
        title: dec(title[1]),
        published: published[1],
      };
    })
    .filter(Boolean)
    .filter(beat => FILTER.test(beat.title));

  let old = [];

  try {
    old = JSON.parse(await readFile(OUT, "utf8"));
    if (!Array.isArray(old)) old = [];
  } catch {
    old = [];
  }

  const map = new Map(old.map(beat => [beat.id, beat]));

  fresh.forEach(beat => map.set(beat.id, beat));

  const all = [...map.values()].sort((a, b) =>
    b.published.localeCompare(a.published)
  );

  await mkdir("public/data", { recursive: true });
  await writeFile(OUT, JSON.stringify(all, null, 2), "utf8");

  console.log(`${fresh.length} nouveaux beats récupérés.`);
  console.log(`${all.length} beats enregistrés au total.`);
}

fetchBeats().catch(error => {
  console.error("Erreur de récupération YouTube :", error);
  process.exitCode = 1;
});
