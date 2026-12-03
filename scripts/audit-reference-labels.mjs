import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

import assert from "node:assert/strict";

// Explicitly labelled ranges must match both endpoints. A single-verse
// label may intentionally link to a wider contextual passage.
function matchesQuranPassage(label, link) {
  return label[1] === link[1] && label[2] === link[2] &&
    (label[3] === undefined || label[3] === link[3]);
}

function parseQuranLabel(title) {
  return /^Quran\s+([0-9]+):([0-9]+)(?:-([0-9]+))?/i.exec(title);
}

function parseQuranLink(url) {
  return /^https:\/\/quran\.com\/(?:en\/)?([0-9]+)\/([0-9]+)(?:-([0-9]+))?(?=\/|$|[?#])/i.exec(url);
}

const examples = [
  ["Quran 4:171-172, Hafs reference", "https://quran.com/4/171-172", true],
  ["Quran 4:171-172", "https://quran.com/4/171", false],
  ["Quran 4:171-172", "https://quran.com/4/171-173", false],
  ["Quran 4:171-172", "https://quran.com/4/170-172", false],
  ["Quran 4:171-172", "https://quran.com/5/171-172", false],
  ["Quran 4:171", "https://quran.com/en/4/171-172?translations=19", true],
  ["Quran 4:171", "https://quran.com/4/171", true]
];
for (const [title, url, expected] of examples) {
  assert.equal(matchesQuranPassage(parseQuranLabel(title), parseQuranLink(url)), expected);
}

let verifiedQuran = 0;
let verifiedHadith = 0;
for (const dirent of await readdir("site/research", { withFileTypes: true })) {
  if (!dirent.isDirectory()) continue;
  const file = join("site/research", dirent.name, "index.html");
  const html = await readFile(file, "utf8");
  const boundary = html.indexOf('<section id="references">');
  if (boundary < 0) continue;
  const register = html.slice(boundary);
  const entries = [...register.matchAll(/<li id="ref-([0-9]+)">([\s\S]*?)<\/li>/g)];

  for (const match of entries) {
    const number = match[1];
    const title = match[2].match(/<strong>([^<]+)<\/strong>/)?.[1] ?? "";
    const url = (match[2].match(/<a href="([^"]+)"/)?.[1] ?? "").replaceAll("&amp;", "&");
    const quranLabel = parseQuranLabel(title);
    const quranLink = parseQuranLink(url);
    if (quranLabel && quranLink) {
      verifiedQuran++;
      if (!matchesQuranPassage(quranLabel, quranLink)) {
        throw new Error(file + ": Quran source " + number + " title does not match its passage URL");
      }
      if (/\band\s+[0-9]+:[0-9]+/i.test(title)) {
        throw new Error(file + ": Quran source " + number + " names multiple passages but links only one");
      }
    }
    const sources = [
      { label: /^Sahih (?:al-)?Bukhari\s+([0-9]+)/i, url: /^https:\/\/sunnah\.com\/bukhari:([0-9]+)/i },
      { label: /^Sahih Muslim\s+([0-9]+[a-z]?)/i, url: /^https:\/\/sunnah\.com\/muslim:([0-9]+[a-z]?)/i }
    ];
    for (const src of sources) {
      const titleId = src.label.exec(title)?.[1];
      const urlId = src.url.exec(url)?.[1];
      if (!titleId || !urlId) continue;
      verifiedHadith++;
      if (titleId.toLowerCase() !== urlId.toLowerCase()) {
        throw new Error(file + ": hadith source " + number + " title does not match its URL");
      }
    }
  }
}
if (!verifiedQuran || !verifiedHadith) throw new Error("No primary references were validated");
console.log("Primary source labels checked: " + verifiedQuran + " Quran passages and " + verifiedHadith + " hadith records.");
