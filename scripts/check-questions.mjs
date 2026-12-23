// Usage: node scripts/check-questions.mjs [lesson-slug ...]   (no args: every lesson)
import { existsSync, readFileSync } from "node:fs";

const src = readFileSync("src/content/curriculum.ts", "utf8");
const lessons = [];
for (const line of src.split("\n")) {
  const l = line.match(/^\s*\{ slug: "([^"]+)", title:/);
  if (l) lessons.push({ slug: l[1], chapters: [] });
  for (const m of line.matchAll(/\bc\("([^"]+)",/g)) lessons.at(-1)?.chapters.push(m[1]);
}
const wanted = process.argv.slice(2);
const rank = { Easy: 0, Medium: 1, Hard: 2 };
let bad = 0, count = 0;
for (const lesson of lessons.filter((x) => !wanted.length || wanted.includes(x.slug))) {
  const file = `src/content/questions/${lesson.slug}.ts`;
  const fail = (msg) => { bad++; console.log(`${lesson.slug}: ${msg}`); };
  if (!existsSync(file)) { fail("file missing"); continue; }
  let rows;
  try { rows = (await import(`../${file}`)).default; } catch (e) { fail(`does not load: ${e.message}`); continue; }
  count += rows.length;
  const titles = new Set();
  let longest = 0, last = [-1, -1];
  rows.forEach((r, i) => {
    const at = `#${i + 1} "${r[0]}"`;
    if (r.length < 9 || r.length > 10 || r.some((v) => typeof v !== "string" || !v.trim())) return fail(`${at}: needs 9 or 10 non-empty strings`);
    const [title, difficulty, chapter, , ...rest] = r;
    const options = rest.slice(0, 4);
    if (!(difficulty in rank)) fail(`${at}: bad difficulty`);
    const c = lesson.chapters.indexOf(chapter);
    if (c < 0) fail(`${at}: unknown chapter ${chapter}`);
    if (c < last[0] || (c === last[0] && rank[difficulty] < last[1])) fail(`${at}: out of order (chapter order, then Easy, Medium, Hard)`);
    last = [c, rank[difficulty]];
    if (titles.has(title)) fail(`${at}: duplicate title`);
    titles.add(title);
    if (new Set(options.map((o) => o.trim().toLowerCase())).size !== 4) fail(`${at}: options repeat`);
    if (options[0].length > Math.max(...options.slice(1).map((o) => o.length))) longest++;
    if (/\b(all|none) of the above\b|\bboth [A-D]\b/i.test(options.join(" "))) fail(`${at}: options must survive shuffling`);
  });
  for (const chapter of lesson.chapters) {
    const n = rows.filter((r) => r[2] === chapter).length;
    if (n < 10) fail(`chapter ${chapter} has ${n} questions, needs 10`);
  }
  if (rows.length && longest / rows.length > 0.4) fail(`the right answer is the longest option in ${longest}/${rows.length}; keep it at 40% or less`);
}
console.log(`${count} questions, ${bad} problems`);
process.exit(bad ? 1 : 0);
