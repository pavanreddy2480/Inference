// Checks src/content/videos.ts: every key is a real chapter, ids look right, none is repeated.
// With --online it also asks YouTube that each video still exists and prints its title and channel
// (behind a proxy, set NODE_USE_ENV_PROXY=1).
import { readdirSync, readFileSync } from "node:fs";

const source = readFileSync("src/content/videos.ts", "utf8");
const chapters = new Set([...readFileSync("src/content/curriculum.ts", "utf8").matchAll(/\bc\("([^"]+)"/g)].map((m) => m[1]));
const keys = [...source.matchAll(/^  "([^"]+)": \[/gm)].map((m) => m[1]);
const ids = [...source.matchAll(/\bv\("([^"]+)"/g)].map((m) => m[1]);
const problems = [
  ...keys.filter((k) => !chapters.has(k)).map((k) => `unknown chapter: ${k}`),
  ...ids.filter((id) => !/^[\w-]{11}$/.test(id)).map((id) => `bad video id: ${id}`),
  ...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `video used twice: ${id}`),
];

// Each listed video must be placed exactly once, in its own chapter.
const files = readdirSync("src/content/lessons", { recursive: true }).filter((f) => f.endsWith(".tsx"));
const placed = files.flatMap((f) => [...readFileSync(`src/content/lessons/${f}`, "utf8").matchAll(/<Watch id="([^"]+)"/g)]
  .map((m) => `${f.split("/").pop().slice(0, -4)} ${m[1]}`));
const listed = [...source.matchAll(/^  "([^"]+)": \[([\s\S]*?)\],?$/gm)]
  .flatMap((m) => [...m[2].matchAll(/\bv\("([^"]+)"/g)].map((x) => `${m[1]} ${x[1]}`));
problems.push(...listed.filter((x) => placed.filter((y) => y === x).length !== 1).map((x) => `not placed exactly once: ${x}`));
problems.push(...placed.filter((x) => !listed.includes(x)).map((x) => `placed but not listed: ${x}`));

if (process.argv.includes("--online")) {
  for (const id of ids) {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`);
    if (!res.ok) { problems.push(`${id}: YouTube answered ${res.status}`); continue; }
    const info = await res.json();
    console.log(`${id}  ${info.author_name}  |  ${info.title}`);
  }
}

console.log(`${ids.length} videos on ${keys.length} chapters`);
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
