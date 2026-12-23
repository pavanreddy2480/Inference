// Reads the course in order and reports what breaks the flow:
//  1. a chapter whose last "Next" line does not name the chapter that really comes next
//  2. a chapter name in <em> or quotes after "chapter" that no longer exists is easy to spot in the printed list
//  3. every phrase that depends on position ("last chapter", "Part D", "next lesson"), with --refs
// Usage: node scripts/check-order.mjs [--refs] [part letters, e.g. AB]
import { readFileSync, existsSync } from "node:fs";
const src = readFileSync("src/content/curriculum.ts", "utf8");
const list = []; let part, lesson;
for (const m of src.slice(src.indexOf("export const parts")).matchAll(/id: "([A-H])", title|\{ slug: "([\w-]+)"|\bc\("([\w-]+)", "([^"]+)"/g)) {
  if (m[1]) part = m[1]; else if (m[2]) lesson = m[2]; else list.push({ part, lesson, slug: m[3], title: m[4] });
}
const args = process.argv.slice(2), refs = args.includes("--refs"), only = args.find((a) => /^[A-H]+$/.test(a));
const plain = (s) => s.replace(/<[^>]+>|\{" "\}/g, " ").replace(/&rsquo;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");
let bad = 0;
list.forEach((c, i) => {
  if (only && !only.includes(c.part)) return;
  const file = `src/content/lessons/${c.lesson}/${c.slug}.tsx`;
  if (!existsSync(file)) { bad++; console.log(`${file}: missing`); return; }
  const text = readFileSync(file, "utf8"), next = list[i + 1];
  if (next && !plain(text.slice(-1800)).includes(next.title)) { bad++; console.log(`${file}: ending does not name the next chapter, "${next.title}"`); }
  if (refs) text.split("\n").forEach((line, n) => {
    if (/\b(next|previous|last|earlier|first) (lesson|chapter|part)s?\b|\b(chapters?|lessons?) (ago|earlier|later|before)\b|\b(earlier|later) in (this|the)\b|\bParts? [A-H]\b|you will (meet|see)|you (met|saw)|recall|remember/i.test(line)) console.log(`${file}:${n + 1}: ${line.trim().slice(0, 260)}`);
  });
});
console.log(bad ? `${bad} problems` : `order ok (${list.length} chapters)`);
process.exitCode = bad ? 1 : 0;
