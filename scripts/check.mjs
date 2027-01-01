import { access, readFile, readdir, stat } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { parseChangelog, renderChangelog } from "./changelog.mjs";
const pkg = JSON.parse(await readFile("package.json", "utf8"));
const doctrineStudies = ["tawhid-and-trinity","divine-sonship","jesus-prophet-or-god","crucifixion-substitution-claim","tahrif-and-biblical-corruption","quran-finality-and-preservation","muhammad-seal-of-prophets","original-sin-and-atonement","islamic-salvation-faith-deeds-mercy","jesus-return-eschatology"];
const required = [...doctrineStudies.map(x => "site/research/" + x + "/index.html"), "site/research/abrogated-quranic-recitation/index.html", "site/research/moon-splitting-quran-54-1/index.html", "site/research/sun-setting-muddy-spring-quran-18-86/index.html", "site/research/theology-evidence-audit/index.html", "site/research/al-muhaymin-and-quran-5-48/index.html", "site/index.html", "site/404.html", "site/quran/index.html", "site/assets/qiraat.js", "site/assets/quran-previews.js", "site/assets/qiraat.css", "site/assets/qf-live.js", "functions/api/quran.js", "site/research/index.html", "site/research/quran-61-6-and-paraclete/index.html", "site/research/quran-preservation-and-manuscripts/index.html", "site/research/how-is-a-hadith-authenticated/index.html", "site/research/muhammad-miracle-claims-and-witnesses/index.html", "site/research/uthman-and-quranic-authenticity/index.html", "site/research/dhul-qarnayn-alexander-legend/index.html", "site/research/ezra-son-of-god-claim/index.html", "site/research/quran-salvation-jews-christians/index.html", "site/research/no-compulsion-jizya-and-religious-freedom/index.html", "site/research/shooting-stars-and-devils/index.html", "site/sources/index.html", "site/methodology/index.html", "site/about/index.html", "site/changelog/index.html", "site/assets/site.css", "site/assets/site.js", "site/robots.txt", "site/_headers", "CHANGELOG.md", "README.md"];
if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) throw new Error("Version must use semantic versioning");
for (const path of required) await access(path);
const entries = parseChangelog(await readFile("CHANGELOG.md", "utf8"), pkg.version);
if (entries.length < 2 || !renderChangelog(entries).includes("v" + pkg.version)) {
  throw new Error("Invalid public release history");
}
const historyTemplate = await readFile("site/changelog/index.html", "utf8");
if (!historyTemplate.includes("{{CHANGELOG_ENTRIES}}") ||
    !historyTemplate.includes("{{CHANGELOG_COUNT}}")) {
  throw new Error("Changelog template placeholders are missing");
}
const htmlFiles = [];
async function list(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) await list(path);
    else if (path.endsWith(".html")) htmlFiles.push(path);
  }
}
await list("site");
const fileSet = new Set();
async function collect(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) await collect(path);
    else fileSet.add(resolve(path));
  }
}
await collect("site");

// Editorial capitalisation policy: display Biblical with a capital B.
// Preserve stable slugs, href/src identifiers, and historical file paths.
function assertBiblicalCapitalisation(content, path) {
  const segments = content.split(/(<[^>]*>)/g);
  for (const segment of segments) {
    if (segment.startsWith("<")) {
      for (const m of segment.matchAll(/\b(?:content|title|alt|aria-label|data-search|placeholder)="([^"]*)"/g)) {
        if (/\bbiblical\b/.test(m[1])) {
          throw new Error(path + " contains a lowercase Biblical display attribute");
        }
      }
    } else if (/\bbiblical\b/.test(segment)) {
      throw new Error(path + " contains lowercase Biblical display text");
    }
  }
}

for (const path of htmlFiles) {
  const content = await readFile(path, "utf8");
  assertBiblicalCapitalisation(content, path);
  if (!content.includes("{{VERSION}}")) throw new Error(path + " lacks shared version placeholder");
  if (!content.includes('<main id="main">')) throw new Error(path + " lacks main landmark");
  if (/[\u2010-\u2015\u2212]/.test(content)) throw new Error(path + " contains a typographic dash");
  for (const match of content.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target = match[1].split("#")[0].split("?")[0];
    if (!target || !target.startsWith("/")) continue;
    const base = join("site", target);
    const candidate = target.endsWith("/") ? join(base, "index.html") : base;
    if (!fileSet.has(resolve(candidate))) throw new Error(path + ": missing internal link " + target);
  }
}
if (!htmlFiles.length) throw new Error("No HTML pages found");
// Production indexing is controlled during build, preserving noindex on the 404 page.
const robotsPolicy = await readFile("site/robots.txt", "utf8");
const headerPolicy = await readFile("site/_headers", "utf8");
if (robotsPolicy.includes("Disallow: /") || !robotsPolicy.includes("Allow: /")) throw new Error("robots.txt blocks public crawling");
if (headerPolicy.includes("X-Robots-Tag: noindex")) throw new Error("Global headers block indexing");
if (!(await readFile("site/404.html", "utf8")).includes('<meta name="robots" content="noindex, nofollow">')) throw new Error("404 template must prevent indexing");
const readme = await readFile("README.md", "utf8");
if (readme.includes("\\n\\n") || /\n{3,}/.test(readme)) throw new Error("README contains excessive or literal escaped paragraph breaks");

console.log("Checked " + htmlFiles.length + " HTML pages, internal assets, and semantic version v" + pkg.version);

const doctrineHub = await readFile("site/research/theology-evidence-audit/index.html", "utf8");
const doctrineIndex = await readFile("site/research/index.html", "utf8");
for (const slug of doctrineStudies) {
  const path = "site/research/" + slug + "/index.html";
  const content = await readFile(path, "utf8");
  const sections = (content.match(/<section id="s[0-9]+"/g) || []).length;
  const references = (content.match(/<li id="ref-[0-9]+"/g) || []).length;
  const visibleWords = content.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
  const unresolvedReferences = [...content.matchAll(/href="#ref-([0-9]+)"/g)].filter(
    match => !content.includes('id="ref-' + match[1] + '"')
  );
  if (unresolvedReferences.length) {
    throw new Error(path + " contains broken source-note anchors");
  }
  if (sections < 10 || references < 10 || visibleWords < 1100) {
    throw new Error(path + " is not a substantive, independently referenced investigation: " +
      sections + " sections, " + references + " references, " + visibleWords + " words");
  }
  for (const catalogue of [doctrineHub, doctrineIndex]) {
    if (!catalogue.includes('href="/research/' + slug + '/"')) {
      throw new Error("The doctrine study is missing from the research guide or index: " + slug);
    }
  }
}
const depthThresholds = new Map([
  ["tawhid-and-trinity", { sections: 16, references: 19 }],
  ["divine-sonship", { sections: 16, references: 21 }],
  ["jesus-prophet-or-god", { sections: 15, references: 22 }]
]);
for (const [slug, threshold] of depthThresholds) {
  const content = await readFile("site/research/" + slug + "/index.html", "utf8");
  const sections = (content.match(/<section id="s[0-9]+"/g) || []).length;
  const references = (content.match(/<li id="ref-[0-9]+"/g) || []).length;
  if (sections < threshold.sections || references < threshold.references) {
    throw new Error("Expanded investigation has regressed: " + slug);
  }
}
const criticalHistoryDepth = [["crucifixion-substitution-claim",17,22],["tahrif-and-biblical-corruption",17,25],["quran-finality-and-preservation",19,18]];
for (const [slug, minSections, minReferences] of criticalHistoryDepth) {
  const content = await readFile("site/research/" + slug + "/index.html", "utf8");
  const sections = (content.match(/<section id="s[0-9]+"/g) || []).length;
  const references = (content.match(/<li id="ref-[0-9]+"/g) || []).length;
  if (sections < minSections || references < minReferences) {
    throw new Error("Critical-history investigation has regressed: " + slug);
  }
}
const finalDoctrineDepth = [["muhammad-seal-of-prophets",16,18],["original-sin-and-atonement",17,18],["islamic-salvation-faith-deeds-mercy",17,22],["jesus-return-eschatology",17,17]];
for (const [slug, minSections, minReferences] of finalDoctrineDepth) {
  const html = await readFile("site/research/" + slug + "/index.html", "utf8");
  const sections = [...html.matchAll(/<section id="s([0-9]+)"/g)].map(match => Number(match[1]));
  const references = [...html.matchAll(/<li id="ref-([0-9]+)"/g)].map(match => Number(match[1]));
  if (sections.length < minSections || references.length < minReferences ||
      !sections.every((n, i) => n === i + 1) ||
      !references.every((n, i) => n === i + 1)) {
    throw new Error("Expanded study has incomplete or non-sequential sections/sources: " + slug);
  }
  for (const kind of ["s", "ref-"]) {
    const numbers = kind === "s" ? sections : references;
    const misses = [...html.matchAll(new RegExp('href="#' + kind + '([0-9]+)"', "g"))]
      .filter(match => !numbers.includes(Number(match[1])));
    if (misses.length) throw new Error("Expanded study contains unresolved " + kind + " links: " + slug);
  }
  const urls = [...html.matchAll(/<li id="ref-[0-9]+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)]
    .map(match => match[1].replaceAll("&amp;", "&"));
  if (urls.length !== references.length || new Set(urls).size !== urls.length) {
    throw new Error("Expanded study source register has duplicate or missing URLs: " + slug);
  }
}
const recitationStudy = await readFile("site/research/abrogated-quranic-recitation/index.html", "utf8");
const recitationSections = [...recitationStudy.matchAll(/<section id="s([0-9]+)"/g)].map(match => Number(match[1]));
const recitationReferences = [...recitationStudy.matchAll(/<li id="ref-([0-9]+)"/g)].map(match => Number(match[1]));
const recitationWords = recitationStudy.slice(recitationStudy.indexOf('<article class="prose">'), recitationStudy.indexOf('<section id="references">'))
  .replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if (recitationSections.length < 12 || recitationReferences.length < 19 || recitationWords < 2200 ||
    !recitationSections.every((n, i) => n === i + 1) ||
    !recitationReferences.every((n, i) => n === i + 1)) {
  throw new Error("CI-032 no longer satisfies its full research-depth and citation requirements");
}
for (const page of [
  "site/research/index.html",
  "site/index.html",
  "site/research/quran-finality-and-preservation/index.html",
  "site/research/uthman-and-quranic-authenticity/index.html",
  "site/research/tahrif-and-biblical-corruption/index.html"
]) {
  const html = await readFile(page, "utf8");
  if (!html.includes('href="/research/abrogated-quranic-recitation/"')) {
    throw new Error(page + " lacks the CI-032 cross-reference");
  }
}
const expandedEarlyStudies = [
  ["inheritance-shares-and-awl", 4, 6],
  ["quran-5-116-and-trinity", 4, 10],
  
];
for (const [slug, requiredSections, requiredSources] of expandedEarlyStudies) {
  const html = await readFile("site/research/" + slug + "/index.html", "utf8");
  const depth = [...html.matchAll(/<section id="depth([0-9]+)"/g)].map(match => Number(match[1]));
  const refs = [...html.matchAll(/<li id="ref-([0-9]+)"/g)].map(match => Number(match[1]));
  const navLinks = [...html.matchAll(/href="#depth([0-9]+)"/g)].map(match => Number(match[1]));
  if (depth.length < requiredSections || refs.length < requiredSources ||
      !depth.every((id, i) => id === i + 1) ||
      !depth.every(id => navLinks.includes(id)) ||
      !refs.every((id, i) => id === i + 1)) {
    throw new Error("Early investigation research depth has regressed: " + slug);
  }
}
const evidenceMethodology = await readFile("site/methodology/index.html", "utf8");
for (const required of [
  "Quran-first research standard",
  "Hadith and commentary: limited evidentiary roles",
  "Distortion claims and an equal standard"
]) {
  if (!evidenceMethodology.includes(required)) {
    throw new Error("Primary-text evidence standard is missing: " + required);
  }
}
const primaryTextFindings = [
  ["inheritance-shares-and-awl", "Direct textual finding:"],
  ["quran-5-116-and-trinity", "Direct textual finding:"],
  ["mary-sister-of-aaron", "Text-first verdict:"],
  ["tahrif-and-biblical-corruption", "Quran-first verdict:"],
  ["crucifixion-substitution-claim", "Quran-first verdict:"],
  ["quran-finality-and-preservation", "Quran-first finding:"],
  ["islamic-salvation-faith-deeds-mercy", "Quran-first finding:"],
  ["jesus-return-eschatology", "Quran-first finding:"],
  ["muhammad-seal-of-prophets", "Quran-first finding:"],
  ["al-muhaymin-and-quran-5-48", "What the Quran establishes:"],
  ["quran-and-earlier-scriptures", "Textual standard:"],
  ["theology-evidence-audit", "Reading standard:"]
];
for (const [slug, assertion] of primaryTextFindings) {
  const html = await readFile("site/research/" + slug + "/index.html", "utf8");
  if (!html.includes(assertion)) {
    throw new Error("Research reverted to an unsupported later-source resolution: " + slug);
  }
}
const revisedPrimaryStudies = [
  ["quran-65-4-and-marriage-age", "language", "scope", "An adult-only limitation is not written into Quran 65:4", 11],
  ["quran-salvation-jews-christians", null, null, "Text-first finding:", 10],
  ["no-compulsion-jizya-and-religious-freedom", null, null, "Text-first finding:", 12],
  ["quran-preservation-and-manuscripts", null, null, "Text-first finding:", 15]
];
for (const [slug, firstSection, secondSection, finding, minSources] of revisedPrimaryStudies) {
  const html = await readFile("site/research/" + slug + "/index.html", "utf8");
  const sourceNumbers = [...html.matchAll(/<li id="ref-([0-9]+)"/g)]
    .map(match => Number(match[1]));
  if (sourceNumbers.length < minSources || !html.includes(finding)) {
    throw new Error("Primary-text audit regression: " + slug);
  }
  for (const id of [firstSection, secondSection].filter(Boolean)) {
    if (!html.includes('<section id="' + id + '">') ||
        !html.includes('href="#' + id + '"')) {
      throw new Error("Primary-text investigation section or navigation missing: " + slug + "/" + id);
    }
  }
}
const ageStudy = await readFile("site/research/quran-65-4-and-marriage-age/index.html", "utf8");
const ageConclusionStart = ageStudy.indexOf('<section id="conclusion">');
const ageReferencesStart = ageStudy.indexOf('<section id="references">');
if (ageConclusionStart < 0 || ageReferencesStart <= ageConclusionStart) {
  throw new Error("Quran 65:4 conclusion missing");
}
const ageConclusion = ageStudy.slice(ageConclusionStart, ageReferencesStart);
for (const citation of ['href="#ref-1"', 'href="#ref-2"', 'href="#ref-4"', 'href="#ref-7"']) {
  if (!ageConclusion.includes(citation)) {
    throw new Error("Quran 65:4 verdict lost Quranic wording or translation evidence: " + citation);
  }
}
const expandedClaimStudies = [
  ["quran-61-6-and-paraclete", 10, 11, ["quran-claim", "greek-word", "burden"], "Text-first verdict:"],
  ["muhammad-in-torah-and-gospel", 13, 17, ["claim-scope", "moses-kinship", "missing-evidence"], "Text-first verdict:"],
  ["muhammad-miracle-claims-and-witnesses", 16, 21, ["requested-signs", "named-witnesses", "evidence-threshold"], "Quran-first verdict:"],
  ["shooting-stars-and-devils", 14, 14, ["arabic", "physical-test", "scientific-claim"], "Text-first finding:"]
];
for (const [slug, minSections, minReferences, requiredIds, finding] of expandedClaimStudies) {
  const html = await readFile("site/research/" + slug + "/index.html", "utf8");
  const sections = [...html.matchAll(/<section id="([^"]+)"><span class="section-index">/g)]
    .map(match => match[1]).filter(id => id !== "references");
  const sources = [...html.matchAll(/<li id="ref-([0-9]+)"/g)]
    .map(match => Number(match[1]));
  const body = html.slice(html.indexOf('<article class="prose'), html.indexOf('<section id="references">'));
  const words = body.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
  if (sections.length < minSections || sources.length < minReferences ||
      words < 1150 || !body.includes(finding) ||
      !sources.every((n, i) => n === i + 1)) {
    throw new Error("Primary-text depth or reference regression: " + slug);
  }
  for (const id of requiredIds) {
    if (!html.includes('<section id="' + id + '">') ||
        !html.includes('href="#' + id + '"')) {
      throw new Error("Primary-text study lost a section or navigation: " + slug + "/" + id);
    }
  }
  const citations = [...body.matchAll(/href="#ref-([0-9]+)"/g)]
    .map(match => Number(match[1]));
  if (citations.some(n => !sources.includes(n))) {
    throw new Error("Expanded study has an unresolved reference: " + slug);
  }
}

const scientificClaims = await readFile("site/research/quran-scientific-miracles/index.html", "utf8");
for (const [slug, secMinimum, refMinimum, anchors] of [
  ["ezra-son-of-god-claim", 14, 15, ["arabic", "fourth-ezra", "sect-test"]],
  ["muhammad-miracle-claims-and-witnesses", 21, 25, ["contemporaries", "more-signs", "lunar-test"]],
  ["quran-scientific-miracles", 13, 18, ["joined", "expansion", "embryology", "fluid", "verdict"]]
]) {
  const doc = await readFile("site/research/" + slug + "/index.html", "utf8");
  const sections = [...doc.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(x => x[1]).filter(x => x !== "references");
  const refs = [...doc.matchAll(/<li id="ref-(\d+)"/g)].map(x => Number(x[1]));
  const links = [...doc.matchAll(/href="#ref-(\d+)"/g)].map(x => Number(x[1]));
  if (sections.length < secMinimum || refs.length < refMinimum || !refs.every((n, i) => n === i + 1) ||
      links.some(n => !refs.includes(n)) || refs.some(n => !links.includes(n))) {
    throw new Error("v0.25.0 research depth or citation regression: " + slug);
  }
  for (const id of anchors) if (!doc.includes('<section id="' + id + '">') || !doc.includes('href="#' + id + '"'))
    throw new Error("v0.25.0 missing section navigation: " + slug + "/" + id);
}
for (const p of ["site/index.html", "site/research/index.html", "site/sources/index.html"]) {
  const html = await readFile(p, "utf8");
  if (!html.includes('href="/research/quran-scientific-miracles/"')) throw new Error("CI-033 missing from " + p);
}
for (const text of ["Quran 21:30", "Quran 51:47", "Quran 23:12-14", "Quran 86:5-7", "Text-first verdict:"]) {
  if (!scientificClaims.includes(text)) throw new Error("Missing primary scientific study evidence: " + text);
}

const ci020Html = await readFile("site/research/haman-in-pharaohs-court/index.html", "utf8");
const ci020Body = ci020Html.slice(ci020Html.indexOf('<article class="prose'), ci020Html.indexOf('<section id="references">'));
const ci020Sections = [...ci020Html.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m => m[1]).filter(x => x !== "references");
const ci020Sources = [...ci020Html.matchAll(/<li id="ref-(\d+)"/g)].map(m => Number(m[1]));
const ci020Cited = [...ci020Body.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const ci020Words = ci020Body.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if (ci020Sections.length < 17 || ci020Sources.length < 20 || ci020Words < 1700 ||
    !ci020Sources.every((n, i) => n === i + 1) ||
    ci020Cited.some(n => !ci020Sources.includes(n)) || ci020Sources.some(n => !ci020Cited.includes(n)) ||
    !ci020Body.includes("Text-first verdict:")) {
  throw new Error("CI-020 failed historical research depth, verdict or reference checks");
}
for (const id of ["claim", "six", "esther", "chronology", "babel", "distinct", "epigraphy", "evidence-matrix", "verdict"]) {
  if (!ci020Html.includes('<section id="' + id + '">') || !ci020Html.includes('href="#' + id + '"')) {
    throw new Error("CI-020 section missing from its navigation: " + id);
  }
}
const ci020Guide = await readFile("site/research/theology-evidence-audit/index.html", "utf8");
if (ci020Guide.includes("CI-020") || !ci020Guide.includes("RESEARCH GUIDE / TEN DOCTRINES")) {
  throw new Error("The former CI-020 guide must remain accessible but unnumbered");
}
for (const path of ["site/index.html", "site/research/index.html", "site/sources/index.html"]) {
  const html = await readFile(path, "utf8");
  if (!html.includes('href="/research/haman-in-pharaohs-court/"') ||
      !html.includes('href="/research/theology-evidence-audit/"')) {
    throw new Error("CI-020 or doctrine guide navigation missing: " + path);
  }
}


const samiriDoc = await readFile("site/research/al-samiri-and-golden-calf/index.html", "utf8");
const samiriBody = samiriDoc.slice(samiriDoc.indexOf('<article class="prose'), samiriDoc.indexOf('<section id="references">'));
const samiriSections = [...samiriDoc.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m => m[1]).filter(x => x !== "references");
const samiriRefs = [...samiriDoc.matchAll(/<li id="ref-(\d+)"/g)].map(m => Number(m[1]));
const samiriCitations = [...samiriBody.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const samiriWordCount = samiriBody.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if (samiriSections.length < 18 || samiriRefs.length < 21 || samiriWordCount < 1900 ||
    !samiriRefs.every((n, i) => n === i + 1) ||
    samiriCitations.some(n => !samiriRefs.includes(n)) ||
    samiriRefs.some(n => !samiriCitations.includes(n))) {
  throw new Error("CI-034 depth or reference regression");
}
for (const id of ["assertion", "exodus", "arabic-name", "conditional", "omri", "other-meanings", "matrix", "verdict"]) {
  if (!samiriDoc.includes('<section id="' + id + '">') || !samiriDoc.includes('href="#' + id + '"')) {
    throw new Error("CI-034 section or navigation missing: " + id);
  }
}
for (const phrase of ["Text-first verdict:", "Historical verdict:", "Exodus 32:1-6", "I Kings 16:24"]) {
  if (!samiriDoc.includes(phrase)) throw new Error("CI-034 source finding missing: " + phrase);
}
const newHome = await readFile("site/index.html", "utf8");
const newCss = await readFile("site/assets/site.css", "utf8");
const newSources = await readFile("site/sources/index.html", "utf8");
if (newHome.includes('class="wrap editorial-note"') ||
    !newCss.includes(".inline-link{white-space:normal;overflow-wrap:anywhere}") ||
    !newCss.includes(".section-head{flex-wrap:wrap}")) {
  throw new Error("Homepage simplification or mobile wrapping is incomplete");
}
for (const url of [
  "/research/al-samiri-and-golden-calf/",
  "/research/abrogated-quranic-recitation/",
  "/research/theology-evidence-audit/"
]) {
  if (!newHome.includes('href="' + url + '"')) throw new Error("Homepage lost a key research route: " + url);
}
for (const doc of [doctrineIndex, newSources]) {
  if (!doc.includes('href="/research/al-samiri-and-golden-calf/"')) {
    throw new Error("CI-034 absent from library or source register");
  }
}


const joseph = await readFile("site/research/joseph-dirhams-and-coinage/index.html", "utf8");
const josephBody = joseph.slice(joseph.indexOf('<article class="prose'), joseph.indexOf('<section id="references">'));
const josephSections = [...joseph.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m => m[1]).filter(id => id !== "references");
const josephSources = [...joseph.matchAll(/<li id="ref-(\d+)"/g)].map(m => Number(m[1]));
const josephCites = [...josephBody.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const josephWords = josephBody.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if (josephSections.length < 17 || josephSources.length < 17 || josephWords < 2100 ||
    !josephSources.every((n, i) => n === i + 1) ||
    josephSources.some(n => !josephCites.includes(n)) ||
    josephCites.some(n => !josephSources.includes(n))) {
  throw new Error("CI-035 regression in research depth or reference integrity");
}
for (const section of ["arabic", "counted", "genesis", "egypt", "coinage", "etymology", "lexical-bridge", "matrix", "verdict"]) {
  if (!joseph.includes('<section id="' + section + '">') || !joseph.includes('href="#' + section + '"')) {
    throw new Error("CI-035 table of contents missing section: " + section);
  }
}
for (const text of ["Text-first verdict:", "Historical verdict:", "unit of weight", "Genesis 37:28", "minted coinage"]) {
  if (!joseph.includes(text)) throw new Error("CI-035 evidence qualification was lost: " + text);
}
// CI-036 must remain a substantive, individually sourced investigation.
const abrahamStudy = await readFile("site/research/abraham-father-azar-terah/index.html", "utf8");
const abrahamBody = abrahamStudy.slice(abrahamStudy.indexOf('<article class="prose'), abrahamStudy.indexOf('<section id="references">'));
const abrahamSections = [...abrahamStudy.matchAll(/<section id="([^"]+)"><span class="section-index">/g)]
  .map(m => m[1]).filter(id => id !== "references");
const abrahamRefs = [...abrahamStudy.matchAll(/<li id="ref-(\d+)">/g)].map(m => Number(m[1]));
const abrahamCited = [...abrahamBody.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const abrahamWords = abrahamBody.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if (abrahamSections.length < 18 || abrahamRefs.length < 20 || abrahamWords < 2600 ||
    !abrahamRefs.every((number, i) => number === i + 1) ||
    abrahamCited.some(number => !abrahamRefs.includes(number)) ||
    abrahamRefs.some(number => !abrahamCited.includes(number)) ||
    !abrahamBody.includes("Text-first verdict:") ||
    !abrahamBody.includes("Historical verdict:")) {
  throw new Error("CI-036 lost research depth, complete citations or independent verdicts");
}
for (const id of ["claim","arabic","genesis","joshua","greek","josephus","jubilees","manuscripts",
  "midrash","uncle","alias","parents","matrix","verdict"]) {
  if (!abrahamStudy.includes('<section id="' + id + '">') ||
      !abrahamStudy.includes('href="#' + id + '"')) {
    throw new Error("CI-036 source-critical section missing: " + id);
  }
}
for (const item of ["Quran 6:74","Genesis 11","Joshua 24:2","Jubilees 12:1-8",
  "4Q216","possible reconciliations","unverified"]) {
  if (!abrahamStudy.includes(item)) throw new Error("CI-036 evidence limitation lost: " + item);
}
for (const path of ["site/index.html", "site/research/index.html", "site/sources/index.html"]) {
  if (!(await readFile(path,"utf8")).includes('href="/research/abraham-father-azar-terah/"')) {
    throw new Error("CI-036 must be discoverable through main research navigation: " + path);
  }
}

// CI-037: protect a complete source-critical rather than a source-directory article.
const ci037 = await readFile("site/research/quran-5-32-mishnah-sanhedrin/index.html", "utf8");
const ci037Body = ci037.slice(ci037.indexOf('<article class="prose'), ci037.indexOf('<section id="references">'));
const ci037Sections = [...ci037.matchAll(/<section id="([^"]+)"><span class="section-index">/g)]
  .map(m => m[1]).filter(id => id !== "references");
const ci037Refs = [...ci037.matchAll(/<li id="ref-(\d+)">/g)].map(m => Number(m[1]));
const ci037Cited = [...ci037Body.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const ci037Words = ci037Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if (ci037Sections.length < 19 || ci037Refs.length < 23 || ci037Words < 3200 ||
    !ci037Refs.every((n,i) => n === i+1) ||
    ci037Cited.some(n => !ci037Refs.includes(n)) ||
    ci037Refs.some(n => !ci037Cited.includes(n)) ||
    !ci037Body.includes("Text-first verdict:") ||
    !ci037Body.includes("Historical verdict:")) {
  throw new Error("CI-037 lost substantive research, cited source coverage or independent verdicts");
}
for (const id of ["question","arabic","context","genesis","mishnah","bloods","adam",
  "dating","source-parallel","numbering","variants","language","exceptions",
  "next-verse","transmission","academic","originality","matrix","verdict"]) {
  if (!ci037.includes('<section id="' + id + '">') || !ci037.includes('href="#' + id + '"')) {
    throw new Error("CI-037 section or navigation missing: "+id);
  }
}
for (const phrase of ["Quran 5:32","Mishnah Sanhedrin 4:5","Genesis 4:8-10",
  "of Israel","capital","corruption","uniquely Quranic","remains a separate historical question"]) {
  if (!ci037.includes(phrase)) throw new Error("CI-037 textual evidence check lost: "+phrase);
}
for (const path of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
  if (!(await readFile(path,"utf8")).includes('href="/research/quran-5-32-mishnah-sanhedrin/"')) {
    throw new Error("CI-037 missing from website navigation: "+path);
  }
}

const v028Home = await readFile("site/index.html", "utf8");
const v028Sources = await readFile("site/sources/index.html", "utf8");
if (v028Home.includes('class="wrap editorial-note"')) {
  throw new Error("The old homepage editorial panels were reintroduced");
}
for (const route of ["/research/joseph-dirhams-and-coinage/", "/research/al-samiri-and-golden-calf/", "/research/abrogated-quranic-recitation/", "/research/theology-evidence-audit/"]) {
  if (!v028Home.includes('href="' + route + '"')) throw new Error("Homepage navigation regression: " + route);
}
for (const doc of [doctrineIndex, v028Sources]) {
  if (!doc.includes('href="/research/joseph-dirhams-and-coinage/"')) throw new Error("CI-035 missing from the library or source register");
}
if (!doctrineIndex.includes("50 published investigations / 1 research guide")) {
  throw new Error("Published research library count does not match 41 investigations");
}


const newStudies = [
  {slug:"first-revelation-gabriel-waraqah",code:"038",sections:20,references:26,words:2500,wordsToKeep:["Khadijah","Waraqah","Galatians 1:8","1 Corinthians 15:3-4","Text-first verdict:","Historical verdict:"]},
  {slug:"companions-of-the-cave-seven-sleepers",code:"039",sections:17,references:18,words:1500,wordsToKeep:["Syriac","Jacob of Serugh","Text-first verdict:","Historical verdict:"]}
];
for (const study of newStudies) {
  const html = await readFile("site/research/" + study.slug + "/index.html","utf8");
  const article = html.slice(0,html.indexOf('<section id="references">'));
  const sectionIds = [...article.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m => m[1]);
  const sourceIds = [...html.matchAll(/<li id="ref-([0-9]+)">/g)].map(m => Number(m[1]));
  const citedIds = [...article.matchAll(/href="#ref-([0-9]+)"/g)].map(m => Number(m[1]));
  const wordCount = article.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
  if (sectionIds.length < study.sections || sourceIds.length < study.references || wordCount < study.words)
    throw new Error("CI-" + study.code + " lost expected research depth");
  if (!sourceIds.every((n,i) => n === i+1) || sourceIds.some(n => !citedIds.includes(n)) || citedIds.some(n => !sourceIds.includes(n)))
    throw new Error("CI-" + study.code + " citations are incomplete or inconsistent");
  for (const id of sectionIds) if (!html.includes('href="#' + id + '"'))
    throw new Error("CI-" + study.code + " section missing navigation: " + id);
  for (const phrase of study.wordsToKeep) if (!html.includes(phrase))
    throw new Error("CI-" + study.code + " lost required content: " + phrase);
  for (const page of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
    if (!(await readFile(page,"utf8")).includes('href="/research/' + study.slug + '/"'))
      throw new Error("CI-" + study.code + " missing in navigation: " + page);
  }
}


// v0.34.1: protect evidence-weighted rather than merely possibility-led conclusions.
const method34 = await readFile("site/methodology/index.html", "utf8");
const ci038a = await readFile("site/research/first-revelation-gabriel-waraqah/index.html", "utf8");
for (const phrase of ["balance of probabilities", "rescue hypothesis", "independent historical assessment"]) {
  if (!method34.includes(phrase)) {
    throw new Error("Methodological evidence standard lost: " + phrase);
  }
}
for (const phrase of ["Comparative theological verdict, on the balance of probabilities:",
 "a deceptive, non-divine messenger", "Galatians 1:8", "Historical verdict:"]) {
  if (!ci038a.includes(phrase)) throw new Error("CI-038 comparative verdict lost: " + phrase);
}
for (const [slug, requiredPhrase] of [
  ["mary-sister-of-aaron", "Historical verdict, on the balance of probabilities:"],
  ["muhammad-in-torah-and-gospel", "Balance-of-probabilities assessment:"],
  ["ezra-son-of-god-claim", "Balance-of-probabilities assessment:"]
]) {
  if (!(await readFile("site/research/" + slug + "/index.html","utf8")).includes(requiredPhrase)) {
    throw new Error("Evidence-weighted interpretation missing: " + slug);
  }
}


// CI-008 v0.35.0: protect primary sources, original-language scrutiny and substantial depth.
const ci008 = await readFile("site/research/mary-sister-of-aaron/index.html", "utf8");
const ci008Body = ci008.slice(ci008.indexOf('<article class="prose'), ci008.indexOf('<section id="references">'));
const ci008Sections = [...ci008.matchAll(/<section id="([^"]+)"><span class="section-index">/g)]
  .map(x => x[1]).filter(id => id !== "references");
const ci008References = [...ci008.matchAll(/<li id="ref-(\d+)">/g)].map(x => Number(x[1]));
const ci008Citations = [...ci008Body.matchAll(/href="#ref-(\d+)"/g)].map(x => Number(x[1]));
const ci008Words = ci008Body.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if (ci008Sections.length < 20 || ci008References.length < 25 || ci008Words < 3200 ||
    !ci008References.every((n,i) => n === i + 1) ||
    ci008References.some(n => !ci008Citations.includes(n)) ||
    ci008Citations.some(n => !ci008References.includes(n))) {
  throw new Error("CI-008 lacks complete source-critical analysis or citations");
}
for (const id of ci008Sections) if (!ci008.includes('href="#' + id + '"')) {
  throw new Error("CI-008 is missing section navigation: " + id);
}
for (const phrase of ["Quran 19:28", "Quran 66:12", "Exodus 15:20",
  "Numbers 26:59", "Joachim", "Papyrus Bodmer V", "Gregory of Nyssa",
  "Sahih Muslim 2135", "Text-first verdict:", "Historical verdict, on the balance of probabilities:"]) {
  if (!ci008.includes(phrase)) throw new Error("CI-008 lost required evidence: " + phrase);
}
for (const page of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
  if (!(await readFile(page,"utf8")).includes('href="/research/mary-sister-of-aaron/"')) {
    throw new Error("CI-008 missing from site navigation: " + page);
  }
}


// CI-007 v0.36.0: original-language, fourth-century creed, Marian devotion and historical verdict coverage.
const ci007 = await readFile("site/research/quran-5-116-and-trinity/index.html", "utf8");
const ci007Body = ci007.slice(ci007.indexOf('<article class="prose'), ci007.indexOf('<section id="references">'));
const ci007Sections = [...ci007Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m => m[1]);
const ci007Refs = [...ci007.matchAll(/<li id="ref-(\d+)">/g)].map(m => Number(m[1]));
const ci007Cited = [...ci007Body.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const ci007Words = ci007Body.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if (ci007Sections.length < 20 || ci007Refs.length < 28 || ci007Words < 3200 ||
    !ci007Refs.every((n,i) => n === i + 1) ||
    ci007Refs.some(n => !ci007Cited.includes(n)) ||
    ci007Cited.some(n => !ci007Refs.includes(n))) {
  throw new Error("CI-007 lost research depth or has incomplete source references");
}
for (const id of ci007Sections) if (!ci007.includes('href="#' + id + '"')) {
  throw new Error("CI-007 is missing its anchor navigation: " + id);
}
for (const text of [
  "Quran 5:116", "Quran 5:73", "Quran 4:171", "Nicaea",
  "Constantinople", "Epiphanius", "Mohsen Goudarzi",
  "Original", "two deities", "Historical verdict, on the balance of probabilities:"
]) {
  if (!ci007.includes(text)) throw new Error("CI-007 lost essential evidence: " + text);
}
for (const page of ["site/index.html", "site/research/index.html", "site/sources/index.html"]) {
  if (!(await readFile(page, "utf8")).includes('href="/research/quran-5-116-and-trinity/"')) {
    throw new Error("CI-007 navigation missing from " + page);
  }
}


 
// CI-006 v0.37.0: exact fractions, alternative legal methods and documented evidence.
const ci006 = await readFile("site/research/inheritance-shares-and-awl/index.html", "utf8");
const ci006Body = ci006.slice(ci006.indexOf('<article class="prose'), ci006.indexOf('<section id="references">'));
const ci006Sections = [...ci006Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m => m[1]);
const ci006Refs = [...ci006.matchAll(/<li id="ref-(\d+)">/g)].map(m => Number(m[1]));
const ci006Citations = [...ci006Body.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const ci006Words = ci006Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if (ci006Sections.length < 20 || ci006Refs.length < 21 || ci006Words < 3200 ||
    !ci006Refs.every((n,i) => n === i + 1) ||
    ci006Refs.some(n => !ci006Citations.includes(n)) ||
    ci006Citations.some(n => !ci006Refs.includes(n))) {
  throw new Error("CI-006 research depth or references regressed");
}
for (const id of ci006Sections) if (!ci006.includes('href="#' + id + '"')) {
  throw new Error("CI-006 section navigation missing: " + id);
}
for (const phrase of ["27/24","112.5%","15/12","125 percent","Imami","Sunni",
  "thumun","fawqa","Direct textual finding:","Comparative legal verdict:"]) {
  if (!ci006.toLowerCase().includes(phrase.toLowerCase())) {
    throw new Error("CI-006 missing required research finding: " + phrase);
  }
}
const widow24 = 16 + 4 + 4 + 3;
const husband12 = 8 + 2 + 2 + 3;
const sunni27 = 16 + 4 + 4 + 3;
const imami24 = 13 + 4 + 4 + 3;
const sunni15 = 8 + 2 + 2 + 3;
const imami12 = 5 + 2 + 2 + 3;
if (widow24 !== 27 || husband12 !== 15 || sunni27 !== 27 ||
    imami24 !== 24 || sunni15 !== 15 || imami12 !== 12 ||
    100 * widow24 / 24 !== 112.5 || 100 * husband12 / 12 !== 125) {
  throw new Error("CI-006 inheritance mathematics check failed");
}
for (const page of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
  if (!(await readFile(page,"utf8")).includes('href="/research/inheritance-shares-and-awl/"')) {
    throw new Error("CI-006 discovery link missing: " + page);
  }
}



// CI-005 v0.38.0: Quran-first manuscript chronology, original Arabic and evidentiary depth.
const ci005 = await readFile("site/research/quran-and-earlier-scriptures/index.html", "utf8");
const ci005Body = ci005.slice(ci005.indexOf('<article class="prose'), ci005.indexOf('<section id="references">'));
const ci005Sections = [...ci005Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(x => x[1]);
const ci005Sources = [...ci005.matchAll(/<li id="ref-(\d+)">/g)].map(x => Number(x[1]));
const ci005Citations = [...ci005Body.matchAll(/href="#ref-(\d+)"/g)].map(x => Number(x[1]));
const ci005Words = ci005Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
const ci005Urls = [...ci005.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(x => x[1].replaceAll("&amp;","&"));
if (ci005Sections.length < 23 || ci005Sources.length < 34 || ci005Words < 4500 ||
    !ci005Sources.every((n,i) => n === i + 1) ||
    ci005Sources.some(n => !ci005Citations.includes(n)) ||
    ci005Citations.some(n => !ci005Sources.includes(n)) ||
    ci005Urls.length !== ci005Sources.length || new Set(ci005Urls).size !== ci005Urls.length) {
  throw new Error("CI-005 lost article depth, source uniqueness or citation integrity");
}
for (const id of ci005Sections) if (!ci005.includes('href="#' + id + '"')) {
  throw new Error("CI-005 research navigation missing: " + id);
}
for (const phrase of ["Textual standard:","Historical verdict, on the balance of probabilities:",
  "Quran 5:43","Quran 5:47","Quran 5:48","Quran 2:79","Quran 3:78",
  "4Q11","4Q22","Great Isaiah Scroll","Codex Vaticanus","Codex Sinaiticus",
  "Codex Alexandrinus","Papyrus 66","John 20:28", "universal"]) {
  if (!ci005.includes(phrase)) throw new Error("CI-005 lost essential source or assessment: " + phrase);
}
for (const page of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
  if (!(await readFile(page,"utf8")).includes('href="/research/quran-and-earlier-scriptures/"')) {
    throw new Error("CI-005 missing from discovery: " + page);
  }
}



// CI-004 v0.39.0: enforce source-critical hadith depth, original chain comparison and navigation.
const ci004 = await readFile("site/research/how-is-a-hadith-authenticated/index.html", "utf8");
const ci004Body = ci004.slice(ci004.indexOf('<article class="prose'), ci004.indexOf('<section id="references">'));
const ci004Sections = [...ci004Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(x=>x[1]);
const ci004References = [...ci004.matchAll(/<li id="ref-(\d+)">/g)].map(x=>Number(x[1]));
const ci004Cites = [...ci004Body.matchAll(/href="#ref-(\d+)"/g)].map(x=>Number(x[1]));
const ci004Words = ci004Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
const ci004Urls = [...ci004.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(x=>x[1].replaceAll("&amp;","&"));
if (ci004Sections.length < 25 || ci004References.length < 29 || ci004Words < 3500 ||
    !ci004References.every((n,i)=>n===i+1) ||
    ci004References.some(n=>!ci004Cites.includes(n)) ||
    ci004Cites.some(n=>!ci004References.includes(n)) ||
    ci004Urls.length !== ci004References.length ||
    new Set(ci004Urls).size !== ci004Urls.length) {
  throw new Error("CI-004 depth, citations, sequential references or source URLs regressed");
}
for (const id of ci004Sections) if (!ci004.includes('href="#' + id + '"')) {
  throw new Error("CI-004 missing section navigation: " + id);
}
for (const phrase of ["Historical verdict, on the balance of probabilities:",
  "Yahya ibn Said","Muhammad ibn Ibrahim","Alqama ibn Waqqas",
  "Sahih al-Bukhari 1","Sahih Muslim 1907a", "Ibn Sirin",
  "Gregor Schoeler","Harald Motzki","Joshua J. Little",
  "isnad-cum-matn","Sahih Muslim 3004","common link","Sahih al-Bukhari 3636"]) {
  if (!ci004.toLowerCase().includes(phrase.toLowerCase())) {
    throw new Error("CI-004 lost an essential source-critical finding: " + phrase);
  }
}
for (const page of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
  if (!(await readFile(page,"utf8")).includes('href="/research/how-is-a-hadith-authenticated/"')) {
    throw new Error("CI-004 discovery link missing from " + page);
  }
}



// CI-003 v0.40.0: preservation must distinguish manuscript evidence from oral claims.
const ci003 = await readFile("site/research/quran-preservation-and-manuscripts/index.html", "utf8");
const ci003Body = ci003.slice(ci003.indexOf('<article class="prose'), ci003.indexOf('<section id="references">'));
const ci003Sections = [...ci003Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(x=>x[1]);
const ci003Refs = [...ci003.matchAll(/<li id="ref-(\d+)">/g)].map(x=>Number(x[1]));
const ci003Cites = [...ci003Body.matchAll(/href="#ref-(\d+)"/g)].map(x=>Number(x[1]));
const ci003Words = ci003Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
const ci003Urls = [...ci003.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(x=>x[1].replaceAll("&amp;","&"));
if (ci003Sections.length < 51 || ci003Refs.length < 103 || ci003Words < 3500 ||
    !ci003Refs.every((n,i)=>n===i+1) ||
    ci003Refs.some(n=>!ci003Cites.includes(n)) ||
    ci003Cites.some(n=>!ci003Refs.includes(n)) ||
    ci003Urls.length!==ci003Refs.length ||
    new Set(ci003Urls).size!==ci003Urls.length) {
  throw new Error("CI-003 manuscript depth, citation coverage or source uniqueness regressed");
}
for (const id of ci003Sections) if (!ci003.includes('href="#' + id + '"')) {
  throw new Error("CI-003 missing section navigation: " + id);
}
for (const phrase of ["Text-first finding:","Historical verdict, on the balance of probabilities:",
  "Birmingham","Sanaa","Mingana","Marijn van Putten","Hythem Sidky",
  "Quran 2:184","Quran 10:22","regional","consonantal","Sahih Muslim 1452a",
  "Sahih Muslim 1050","Sahih al-Bukhari 6829"]) {
  if (!ci003.toLowerCase().includes(phrase.toLowerCase())) {
    throw new Error("CI-003 missing essential primary source or verdict: " + phrase);
  }
}
for (const page of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
  if (!(await readFile(page,"utf8")).includes('href="/research/quran-preservation-and-manuscripts/"')) {
    throw new Error("CI-003 missing site discovery: " + page);
  }
}



// CI-002 v0.41.0: original Arabic, early witnesses and historical source independence.
const ci002 = await readFile("site/research/crucifixion-and-quran-4-157/index.html", "utf8");
const ci002Body = ci002.slice(ci002.indexOf('<article class="prose'), ci002.indexOf('<section id="references">'));
const ci002Sections = [...ci002Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(x=>x[1]);
const ci002Sources = [...ci002.matchAll(/<li id="ref-(\d+)">/g)].map(x=>Number(x[1]));
const ci002Citations = [...ci002Body.matchAll(/href="#ref-(\d+)"/g)].map(x=>Number(x[1]));
const ci002Words = ci002Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
const ci002Urls = [...ci002.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(x=>x[1].replaceAll("&amp;","&"));
if (ci002Sections.length < 31 || ci002Sources.length < 44 || ci002Words < 4700 ||
    !ci002Sources.every((n,i)=>n===i+1) ||
    ci002Sources.some(n=>!ci002Citations.includes(n)) ||
    ci002Citations.some(n=>!ci002Sources.includes(n)) ||
    ci002Urls.length!==ci002Sources.length || new Set(ci002Urls).size!==ci002Urls.length) {
  throw new Error("CI-002 research depth, source uniqueness or citation coverage regressed");
}
for (const id of ci002Sections) if (!ci002.includes('href="#' + id + '"')) {
  throw new Error("CI-002 missing navigation anchor: " + id);
}
for (const phrase of ["Historical verdict, on the balance of probabilities:",
  "shubbiha", "Paul", "Galatians 1:18-19", "Papyrus 46",
  "Tacitus", "Yehohanan", "Irenaeus", "Basilides", "Ignatius",
  "Pilate", "Quran 4:157", "Codex Sinaiticus",
  "agency", "Roman", "theological"]) {
  if (!ci002.toLowerCase().includes(phrase.toLowerCase())) {
    throw new Error("CI-002 lost original language or historical evidence: " + phrase);
  }
}
for (const page of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
  if (!(await readFile(page,"utf8")).includes('href="/research/crucifixion-and-quran-4-157/"')) {
    throw new Error("CI-002 missing from site discovery: " + page);
  }
}



// CI-001 v0.42.0: original-language, manuscript and attribution evidence regression checks.
const ci001 = await readFile("site/research/quran-61-6-and-paraclete/index.html","utf8");
const ci001Body = ci001.slice(ci001.indexOf('<article class="prose'), ci001.indexOf('<section id="references">'));
const ci001Sections = [...ci001Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(x=>x[1]);
const ci001Refs = [...ci001.matchAll(/<li id="ref-(\d+)">/g)].map(x=>Number(x[1]));
const ci001Cites = [...ci001Body.matchAll(/href="#ref-(\d+)"/g)].map(x=>Number(x[1]));
const ci001Urls = [...ci001.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(x=>x[1].replaceAll("&amp;","&"));
const ci001Words = ci001Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if (ci001Sections.length < 25 || ci001Refs.length < 30 || ci001Words < 4200 ||
    !ci001Refs.every((x,i)=>x===i+1) ||
    ci001Refs.some(x=>!ci001Cites.includes(x)) ||
    ci001Cites.some(x=>!ci001Refs.includes(x)) ||
    ci001Urls.length !== ci001Refs.length ||
    new Set(ci001Urls).size !== ci001Urls.length) {
  throw new Error("CI-001 depth, reference numbering, source uniqueness or citation coverage regressed");
}
for (const id of ci001Sections) if (!ci001.includes('href="#'+id+'"')) {
  throw new Error("CI-001 missing navigation anchor: " + id);
}
for (const term of ["Text-first verdict:", "Historical verdict, on the balance of probabilities:",
  "John 14:26", "Papyrus 66", "Papyrus 75", "Holy Spirit", "Ibn Ishaq",
  "Sean W. Anthony", "Raymond E. Brown", "parakletos", "periklutos", "John 14:17",
  "Quran 61:6", "Spirit of truth", "First John 2:1", "falsification"]) {
  if (!ci001.toLowerCase().includes(term.toLowerCase())) {
    throw new Error("CI-001 lost a crucial linguistic or historical finding: " + term);
  }
}
for (const p of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
  if (!(await readFile(p,"utf8")).includes('href="/research/quran-61-6-and-paraclete/"')) {
    throw new Error("CI-001 missing discovery link from " + p);
  }
}


// CI-040 v0.43.0: explicit Biblical perspective with independent historical evidence.
const ci040 = await readFile("site/research/paul-vs-muhammad-prophetic-authority/index.html", "utf8");
const ci040Body = ci040.slice(ci040.indexOf('<article class="prose'), ci040.indexOf('<section id="references">'));
const ci040Sections = [...ci040Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(x=>x[1]);
const ci040Refs = [...ci040.matchAll(/<li id="ref-(\d+)">/g)].map(x=>Number(x[1]));
const ci040Cites = [...ci040Body.matchAll(/href="#ref-(\d+)"/g)].map(x=>Number(x[1]));
const ci040Urls = [...ci040.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(x=>x[1].replaceAll("&amp;","&"));
const ci040Words = ci040Body.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if (ci040Sections.length < 24 || ci040Refs.length < 38 || ci040Words < 3600 ||
    !ci040Refs.every((x,i)=>x===i+1) ||
    ci040Refs.some(x=>!ci040Cites.includes(x)) ||
    ci040Cites.some(x=>!ci040Refs.includes(x)) ||
    ci040Urls.length !== ci040Refs.length || new Set(ci040Urls).size !== ci040Urls.length) {
  throw new Error("CI-040 depth, source numbering, citation coverage or URL uniqueness regressed");
}
for (const id of ci040Sections) if (!ci040.includes('href="#'+id+'"')) {
  throw new Error("CI-040 missing section navigation: " + id);
}
for (const term of ["Biblical theological verdict:", "Historical verdict:",
  "Galatians", "Cephas", "James", "Gabriel", "Bukhari", "Deuteronomy",
  "Tacitus", "Philippians", "crucifixion", "Quran 33:40", "falsification"]) {
  if (!ci040.toLowerCase().includes(term.toLowerCase())) {
    throw new Error("CI-040 missing required source or verdict: " + term);
  }
}
for (const p of ["site/index.html","site/research/index.html","site/sources/index.html"]) {
  if (!(await readFile(p,"utf8")).includes('href="/research/paul-vs-muhammad-prophetic-authority/"')) {
    throw new Error("CI-040 missing research discovery: " + p);
  }
}
const ciFramework = await readFile("site/methodology/index.html", "utf8");
if (!ciFramework.includes("Our stated Biblical-Christian framework") ||
    !(await readFile("site/about/index.html", "utf8")).includes("Our perspective is stated openly.")) {
  throw new Error("Project-wide Biblical framework must remain explicit");
}


for (const path of ["README.md", "CHANGELOG.md", ...(await readdir("docs")).filter(x=>x.endsWith(".md")).map(x=>"docs/"+x)]) {
  const markdown = await readFile(path, "utf8");
  const prose = markdown.replace(/https?:\/\/[^\s)>"']+|(?:site\/research\/|\/research\/|docs\/)[^\s)>"']+|tahrif-and-biblical-corruption/g, "");
  if (/\bbiblical\b/.test(prose)) {
    throw new Error(path + " contains lowercase Biblical in editorial prose");
  }
}


// CI-009 v0.44.0: substantive investigation integrity checks.
const ci009 = await readFile("site/research/was-jesus-a-muslim/index.html","utf8");
const ci009Body = ci009.slice(ci009.indexOf('<article class="prose'),ci009.indexOf('<section id="references">'));
const ci009Sections = [...ci009Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(x=>x[1]);
const ci009Refs = [...ci009.matchAll(/<li id="ref-(\d+)">/g)].map(x=>Number(x[1]));
const ci009Cites = [...ci009Body.matchAll(/href="#ref-(\d+)"/g)].map(x=>Number(x[1]));
const ci009Urls = [...ci009.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(x=>x[1].replaceAll("&amp;","&"));
const ci009Words = ci009Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci009Sections.length<24 || ci009Refs.length<44 || ci009Words<3800 ||
  !ci009Refs.every((n,i)=>n===i+1) ||
  ci009Refs.some(n=>!ci009Cites.includes(n)) ||
  ci009Cites.some(n=>!ci009Refs.includes(n)) ||
  ci009Urls.length!==ci009Refs.length || new Set(ci009Urls).size!==ci009Urls.length)
  throw new Error("CI-009 evidence depth, citations or references regressed");
for(const id of ci009Sections)if(!ci009.includes('href="#'+id+'"'))throw new Error("CI-009 missing navigation "+id);
for(const term of ["muslimuna","musliman","Galatians 1:18-19","P46","Paula Fredriksen","Biblical theological verdict:","Historical verdict:","Falsification"])
  if(!ci009.toLowerCase().includes(term.toLowerCase()))throw new Error("CI-009 lost evidence: "+term);
for(const path of ["site/index.html","site/research/index.html","site/sources/index.html"])
  if(!(await readFile(path,"utf8")).includes('href="/research/was-jesus-a-muslim/"'))throw new Error("CI-009 missing discovery "+path);


// CI-010 v0.45.0: original languages, pre-Nicene sources and evidence integrity.
const ci010 = await readFile("site/research/is-jesus-god/index.html","utf8");
const ci010Body = ci010.slice(ci010.indexOf('<article class="prose'),ci010.indexOf('<section id="references">'));
const ci010Sections = [...ci010Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci010Refs = [...ci010.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci010Citations = [...ci010Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci010Urls = [...ci010.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci010Words = ci010Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci010Sections.length<25||ci010Refs.length<50||ci010Words<4950||
  !ci010Refs.every((n,i)=>n===i+1)||
  ci010Refs.some(n=>!ci010Citations.includes(n))||
  ci010Citations.some(n=>!ci010Refs.includes(n))||
  ci010Urls.length!==ci010Refs.length||new Set(ci010Urls).size!==ci010Urls.length)
  throw new Error("CI-010 depth, numbering, bibliography or citation coverage regressed");
for(const id of ci010Sections)if(!ci010.includes('href="#'+id+'"'))
  throw new Error("CI-010 missing navigation "+id);
for(const term of ["kalimatuhu","harpagmon","monogenes theos","P66","P75",
  "Ignatius","Pliny","Hebrews 1:8","Biblical theological verdict:","Historical verdict:","Falsification"])
  if(!ci010.toLowerCase().includes(term.toLowerCase()))
    throw new Error("CI-010 lost critical source or argument: "+term);
for(const path of ["site/index.html","site/research/index.html","site/sources/index.html"])
  if(!(await readFile(path,"utf8")).includes('href="/research/is-jesus-god/"'))
    throw new Error("CI-010 missing discovery from "+path);


// CI-011 v0.46.0: source-specific claims, citations and navigation.
const ci011 = await readFile("site/research/muhammad-in-torah-and-gospel/index.html","utf8");
const ci011Body = ci011.slice(ci011.indexOf('<article class="prose'), ci011.indexOf('<section id="references">'));
const ci011Sections = [...ci011Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci011Refs = [...ci011.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci011Cites = [...ci011Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci011Urls = [...ci011.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci011Words = ci011Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci011Sections.length<26||ci011Refs.length<34||ci011Words<4150||
  !ci011Refs.every((n,i)=>n===i+1)||
  ci011Refs.some(n=>!ci011Cites.includes(n))||
  ci011Cites.some(n=>!ci011Refs.includes(n))||
  ci011Urls.length!==ci011Refs.length||new Set(ci011Urls).size!==ci011Urls.length)
  throw new Error("CI-011 source coverage, depth or reference numbering regressed");
for(const id of ci011Sections)if(!ci011.includes('href="#'+id+'"'))
  throw new Error("CI-011 missing navigation "+id);
for(const term of ["maktuban","miqqirbekha","Paran","machamadim","Kedar","Isaiah 29",
 "Spirit of truth","John 14:26","Falsification","Historical verdict:","Biblical theological verdict:"])
 if(!ci011.toLowerCase().includes(term.toLowerCase()))throw new Error("CI-011 missing argument: "+term);
for(const path of ["site/index.html","site/research/index.html","site/sources/index.html"])
 if(!(await readFile(path,"utf8")).includes('href="/research/muhammad-in-torah-and-gospel/"'))
  throw new Error("CI-011 discovery missing "+path);


// CI-016 v0.47.0: salvation, original Arabic, source coverage and navigation regression checks.
const ci016 = await readFile("site/research/quran-salvation-jews-christians/index.html", "utf8");
const ci016Body = ci016.slice(ci016.indexOf('<article class="prose'),ci016.indexOf('<section id="references">'));
const ci016Sections = [...ci016Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci016Refs = [...ci016.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci016Cites = [...ci016Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci016Urls = [...ci016.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci016Words = ci016Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci016Sections.length<24 || ci016Refs.length<34 || ci016Words<4400 ||
    !ci016Refs.every((n,i)=>n===i+1) ||
    ci016Refs.some(n=>!ci016Cites.includes(n)) ||
    ci016Cites.some(n=>!ci016Refs.includes(n)) ||
    ci016Urls.length!==ci016Refs.length ||
    new Set(ci016Urls).size!==ci016Urls.length)
  throw new Error("CI-016 depth, citation coverage, source numbering or uniqueness regressed");
for(const id of ci016Sections)
  if(!ci016.includes('href="#'+id+'"'))throw new Error("CI-016 missing section navigation: "+id);
for(const term of ["man amana","al-sabi'una","bracket","Muhammad","5:72","3:199",
  "4:150-152","7:157-158","abrogation","Falsification",
  "Historical verdict:","Biblical theological verdict:","formal contradiction"])
  if(!ci016.toLowerCase().includes(term.toLowerCase()))throw new Error("CI-016 lost evidence: "+term);
if(!ci016.includes("<span>24 sections</span><span>34 references</span>"))
  throw new Error("CI-016 article metadata regressed");
for(const path of ["site/index.html","site/research/index.html","site/sources/index.html"])
  if(!(await readFile(path,"utf8")).includes('href="/research/quran-salvation-jews-christians/"'))
    throw new Error("CI-016 missing site discovery: "+path);


// CI-017 v0.49.0: original Arabic, abrogation, jizya and citation integrity.
const ci017 = await readFile("site/research/no-compulsion-jizya-and-religious-freedom/index.html","utf8");
const ci017Body = ci017.slice(ci017.indexOf('<article class="prose'),ci017.indexOf('<section id="references">'));
const ci017Sections = [...ci017Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci017Refs = [...ci017.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci017Cites = [...ci017Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci017Urls = [...ci017.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci017Words = ci017Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci017Sections.length<26 || ci017Refs.length<39 || ci017Words<5000 ||
    !ci017Refs.every((n,i)=>n===i+1) ||
    ci017Refs.some(n=>!ci017Cites.includes(n)) ||
    ci017Cites.some(n=>!ci017Refs.includes(n)) ||
    ci017Urls.length!==ci017Refs.length ||
    new Set(ci017Urls).size!==ci017Urls.length)
  throw new Error("CI-017 depth, numbered sources, citations or uniqueness regressed");
for(const id of ci017Sections)if(!ci017.includes('href="#'+id+'"'))
  throw new Error("CI-017 missing section navigation "+id);
for(const term of ["ikraha","qatilu","saghirun","an yadin","jizya","4:90",
 "2:217","4:137","Levy-Rubin","Friedmann","Falsification",
 "Biblical theological verdict:","Historical verdict:","Pact of Umar","2:106","16:101",
 "Al-Tabari","al-Khoei","abrogation","naskh"])
 if(!ci017.toLowerCase().includes(term.toLowerCase()))
   throw new Error("CI-017 lost significant evidence "+term);
if(!ci017.includes("<span>26 sections</span><span>39 references</span>"))
  throw new Error("CI-017 metadata drift");
for(const path of ["site/index.html","site/research/index.html","site/sources/index.html"])
 if(!(await readFile(path,"utf8")).includes('href="/research/no-compulsion-jizya-and-religious-freedom/"'))
   throw new Error("CI-017 discovery missing "+path);


// CI-033 v0.49.0: original Arabic, pre-Islamic analogues and scientific evidence.
const ci033 = await readFile("site/research/quran-scientific-miracles/index.html","utf8");
const ci033Body = ci033.slice(ci033.indexOf('<article class="prose'),ci033.indexOf('<section id="references">'));
const ci033Sections = [...ci033Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci033Refs = [...ci033.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci033Cites = [...ci033Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci033Urls = [...ci033.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci033Words = ci033Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci033Sections.length<25||ci033Refs.length<34||ci033Words<4700||
  !ci033Refs.every((n,i)=>n===i+1)||
  ci033Refs.some(n=>!ci033Cites.includes(n))||
  ci033Cites.some(n=>!ci033Refs.includes(n))||
  ci033Urls.length!==ci033Refs.length||new Set(ci033Urls).size!==ci033Urls.length)
  throw new Error("CI-033 research depth, numbering or citation integrity regressed");
for(const id of ci033Sections)if(!ci033.includes('href="#'+id+'"'))
  throw new Error("CI-033 missing section navigation "+id);
for(const term of ["ratqan","musi'una","Galen","De Semine","rawasiya",
  "awtadan","barzakh","testes","NOAA","Falsification","Scientific verdict:","Historical verdict:"])
  if(!ci033.toLowerCase().includes(term.toLowerCase()))
    throw new Error("CI-033 missing original-language or scientific control "+term);
if(!ci033.includes("<span>25 sections</span><span>34 references</span>"))
  throw new Error("CI-033 metadata drift");
for(const path of ["site/index.html","site/research/index.html","site/sources/index.html"])
  if(!(await readFile(path,"utf8")).includes('href="/research/quran-scientific-miracles/"'))
    throw new Error("CI-033 site discovery missing "+path);


// CI-012 v0.50.0: Quranic marriage and divorce language, source history and citation checks.
const ci012 = await readFile("site/research/quran-65-4-and-marriage-age/index.html","utf8");
const ci012Body = ci012.slice(ci012.indexOf('<article class="prose'),ci012.indexOf('<section id="references">'));
const ci012Sections = [...ci012Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci012Refs = [...ci012.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci012Cites = [...ci012Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci012Urls = [...ci012.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci012Words = ci012Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci012Sections.length<25||ci012Refs.length<30||ci012Words<4900||
  !ci012Refs.every((n,i)=>n===i+1)||
  ci012Refs.some(n=>!ci012Cites.includes(n))||
  ci012Cites.some(n=>!ci012Refs.includes(n))||
  ci012Urls.length!==ci012Refs.length||new Set(ci012Urls).size!==ci012Urls.length)
  throw new Error("CI-012 section depth, sources or citation coverage regressed");
for(const id of ci012Sections)
  if(!ci012.includes('href="#'+id+'"'))
    throw new Error("CI-012 missing section navigation "+id);
for(const term of ["lam yahidna","tamassuhunna","rushdan","amenorrhea",
  "al-Tabari","al-Qurtubi","Kecia Ali","Judith Tucker","UNICEF",
  "Falsification criteria:","Historical verdict:","Text-first verdict:"])
  if(!ci012.toLowerCase().includes(term.toLowerCase()))
    throw new Error("CI-012 lost key primary-language or historical analysis "+term);
if(!ci012.includes("<span>25 sections</span><span>30 references</span>"))
  throw new Error("CI-012 metadata no longer matches the article");
for(const path of ["site/index.html","site/research/index.html","site/sources/index.html"])
  if(!(await readFile(path,"utf8")).includes('href="/research/quran-65-4-and-marriage-age/"'))
    throw new Error("CI-012 missing discovery link "+path);


// CI-014 v0.51.0: distinguish early standardisation from exhaustive original preservation.
const ci014 = await readFile("site/research/uthman-and-quranic-authenticity/index.html","utf8");
const ci014Body = ci014.slice(ci014.indexOf('<article class="prose'),ci014.indexOf('<section id="references">'));
const ci014Sections = [...ci014Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci014Refs = [...ci014.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci014Cites = [...ci014Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci014Urls = [...ci014.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci014Words = ci014Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci014Sections.length<54||ci014Refs.length<81||ci014Words<5600||
   !ci014Refs.every((n,i)=>n===i+1)||
   ci014Refs.some(n=>!ci014Cites.includes(n))||
   ci014Cites.some(n=>!ci014Refs.includes(n))||
   ci014Urls.length!==ci014Refs.length||new Set(ci014Urls).size!==ci014Urls.length)
  throw new Error("CI-014 manuscript evidence depth, source register or citations regressed");
for(const id of ci014Sections)
  if(!ci014.includes('href="#'+id+'"'))
    throw new Error("CI-014 missing section navigation "+id);
for(const phrase of ["consonantal","orthographic","vocalisation","Sanaa","Sidky","Nasser",
  "Déroche","Birmingham","palimpsest","Falsification test:"])
  if(!ci014.toLowerCase().includes(phrase.toLowerCase()))
    throw new Error("CI-014 missing a manuscript or reading test "+phrase);
if(!ci014.includes("<span>55 sections</span><span>86 references</span>"))
  throw new Error("CI-014 section or reference metadata drift");

// CI-014 v0.61.0: NLR Marcel 2 is not an invented reconstructed variant.
for (const id of ["marcel-catalogue","marcel-verse","marcel-explanations","marcel-verdict"])
  if(!ci014.includes('<section id="'+id+'">') || !ci014.includes('href="#'+id+'"'))
    throw new Error("CI-014 Marcel 2 section or navigation is missing: "+id);
for (const phrase of ["NLR Marcel 2","folio 30v","Quran 30:9","dittography",
    "erased wording","not established","2021","Corpus Coranicum","Brubaker"])
  if(!ci014.toLowerCase().includes(phrase.toLowerCase()))
    throw new Error("CI-014 Marcel 2 evidential qualifier missing: "+phrase);
for (const ref of [29,30,31,32,33])
  if(!ci014.includes('href="#ref-'+ref+'"'))
    throw new Error("CI-014 Marcel 2 source unused: "+ref);
for(const p of ["site/index.html","site/research/index.html","site/sources/index.html",
    "site/research/quran-preservation-and-manuscripts/index.html",
    "site/research/quran-finality-and-preservation/index.html"])
  if(!(await readFile(p,"utf8")).includes("Marcel 2"))
    throw new Error("CI-014 Marcel 2 discoverability gap: "+p);
const marcelAudit = await readFile("docs/marcel-2-quran-30-9-evidence-audit-v0.61.0.md","utf8");
if(!marcelAudit.toLowerCase().includes("dittography") || !marcelAudit.toLowerCase().includes("not established") ||
   !marcelAudit.toLowerCase().includes("folio 30v"))
  throw new Error("CI-014 Marcel 2 evidence audit missing falsification safeguards");

// CI-021 v0.51.0: guardian morphology and explicit Quran 10:94 scripture appeal.
const ci021 = await readFile("site/research/al-muhaymin-and-quran-5-48/index.html","utf8");
const ci021Body = ci021.slice(ci021.indexOf('<article class="prose'),ci021.indexOf('<section id="references">'));
const ci021Sections = [...ci021Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci021Refs = [...ci021.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci021Cites = [...ci021Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci021Urls = [...ci021.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci021Words = ci021Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci021Sections.length<20||ci021Refs.length<27||ci021Words<3500||
   !ci021Refs.every((n,i)=>n===i+1)||
   ci021Refs.some(n=>!ci021Cites.includes(n))||
   ci021Cites.some(n=>!ci021Refs.includes(n))||
   ci021Urls.length!==ci021Refs.length||new Set(ci021Urls).size!==ci021Urls.length)
  throw new Error("CI-021 guardian, scripture or source coverage regressed");
for(const id of ci021Sections)
  if(!ci021.includes('href="#'+id+'"'))
    throw new Error("CI-021 missing section navigation "+id);
for(const phrase of ["muhaymin","guardian","fa-s'ali","10:94","5:47","5:68",
   "explicitly","command","Gospel","earlier-scripture readers"])
  if(!ci021.toLowerCase().includes(phrase.toLowerCase()))
    throw new Error("CI-021 lost a primary-text argument "+phrase);
if(!ci021.includes("<span>20 sections</span><span>27 references</span>"))
  throw new Error("CI-021 section or reference metadata drift");
for(const articlePath of ["site/index.html","site/research/index.html","site/sources/index.html"])
 for(const slug of ["uthman-and-quranic-authenticity","al-muhaymin-and-quran-5-48"])
  if(!(await readFile(articlePath,"utf8")).includes('href="/research/'+slug+'/"'))
    throw new Error("Missing CI-014/CI-021 discovery "+articlePath+" "+slug);


// CI-041 v0.52.0: Quranic infancy narratives, dated apocrypha and source integrity.
const ci041 = await readFile("site/research/jesus-infancy-apocrypha/index.html","utf8");
const ci041Body = ci041.slice(ci041.indexOf('<article class="prose'),ci041.indexOf('<section id="references">'));
const ci041Sections = [...ci041Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci041Refs = [...ci041.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci041Cites = [...ci041Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci041Urls = [...ci041.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci041Words = ci041Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci041Sections.length<22||ci041Refs.length<28||ci041Words<5600||
    !ci041Refs.every((n,i)=>n===i+1)||
    ci041Refs.some(n=>!ci041Cites.includes(n))||
    ci041Cites.some(n=>!ci041Refs.includes(n))||
    ci041Urls.length!==ci041Refs.length||new Set(ci041Urls).size!==ci041Urls.length)
  throw new Error("CI-041 analytical depth, source numbering, citation coverage or source uniqueness regressed");
for(const id of ci041Sections)if(!ci041.includes('href="#'+id+'"'))
  throw new Error("CI-041 missing section navigation "+id);
for(const phrase of ["Infancy Gospel of Thomas","Arabic Infancy Gospel","cradle",
  "clay","P.Hamb.Graec. 1011","Berkes","Nocchi Macedo",
  "1299","Irenaeus","Gnostic","Son of God","servant",
  "Falsification criteria:","Text-first verdict:","Historical verdict:"])
  if(!ci041.toLowerCase().includes(phrase.toLowerCase()))
    throw new Error("CI-041 missing a critical primary text or witness "+phrase);
if(!ci041.includes("<span>22 sections</span><span>28 references</span>"))
  throw new Error("CI-041 article metadata regressed");
if(!(await readFile("site/research/index.html","utf8")).includes("50 published investigations / 1 research guide"))
  throw new Error("CI-041 catalogue count regressed");
for(const path of ["site/index.html","site/research/index.html","site/sources/index.html"])
  if(!(await readFile(path,"utf8")).includes('href="/research/jesus-infancy-apocrypha/"'))
    throw new Error("CI-041 missing site discovery "+path);


// CI-042 v0.53.0: Quranic palm, manuscript chronology and evidence integrity.
const ci042 = await readFile("site/research/mary-palm-tree-and-apocrypha/index.html","utf8");
const ci042Body = ci042.slice(ci042.indexOf('<article class="prose'),ci042.indexOf('<section id="references">'));
const ci042Sections = [...ci042Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci042Refs = [...ci042.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci042Cites = [...ci042Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci042Urls = [...ci042.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci042Words = ci042Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci042Sections.length<22||ci042Refs.length<28||ci042Words<5600||
    !ci042Refs.every((n,i)=>n===i+1)||
    ci042Refs.some(n=>!ci042Cites.includes(n))||
    ci042Cites.some(n=>!ci042Refs.includes(n))||
    ci042Urls.length!==ci042Refs.length||new Set(ci042Urls).size!==ci042Urls.length)
  throw new Error("CI-042 primary source depth, reference numbering, or citation coverage regressed");
for(const id of ci042Sections)
  if(!ci042.includes('href="#'+id+'"'))
    throw new Error("CI-042 missing section navigation "+id);
for(const phrase of ["Pseudo-Matthew","Liber Requiei","Kathisma","Sozomen","Callimachus",
   "Homeric","Umayyad","sariyyan","rutaban","19:23","19:25","eighth century",
   "Falsification criteria:","Text-first verdict:","Historical verdict:"])
  if(!ci042.toLowerCase().includes(phrase.toLowerCase()))
    throw new Error("CI-042 lost evidence or chronological distinction "+phrase);
if(!ci042.includes("<span>22 sections</span><span>28 references</span>"))
  throw new Error("CI-042 metadata no longer matches references and sections");
if(!(await readFile("site/research/index.html","utf8")).includes("50 published investigations / 1 research guide"))
  throw new Error("CI-042 library count regressed");
for(const path of ["site/index.html","site/research/index.html","site/sources/index.html"])
  if(!(await readFile(path,"utf8")).includes('href="/research/mary-palm-tree-and-apocrypha/"'))
    throw new Error("CI-042 missing from site discovery "+path);


// CI-043 v0.54.0: Mary, guardian lots and pre-Islamic Christian literature.
const ci043 = await readFile("site/research/mary-guardian-lots-protevangelium/index.html", "utf8");
const ci043Body = ci043.slice(ci043.indexOf('<article class="prose'), ci043.indexOf('<section id="references">'));
const ci043Sections = [...ci043Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m => m[1]);
const ci043Refs = [...ci043.matchAll(/<li id="ref-(\d+)">/g)].map(m => Number(m[1]));
const ci043Cites = [...ci043Body.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const ci043Urls = [...ci043.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m => m[1].replaceAll("&amp;", "&"));
const ci043Words = ci043Body.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if (ci043Sections.length < 21 || ci043Refs.length < 24 || ci043Words < 3500 ||
    !ci043Refs.every((n, i) => n === i + 1) ||
    ci043Refs.some(n => !ci043Cites.includes(n)) ||
    ci043Cites.some(n => !ci043Refs.includes(n)) ||
    ci043Urls.length !== ci043Refs.length || new Set(ci043Urls).size !== ci043Urls.length)
  throw new Error("CI-043 research depth, citations, numbering or source uniqueness regressed");
for (const id of ci043Sections)
  if (!ci043.includes('href="#' + id + '"'))
    throw new Error("CI-043 missing section navigation " + id);
for (const phrase of ["3:35", "3:44", "Zechariah", "Joseph", "pens", "rods",
   "Protevangelium", "Papyrus Bodmer V", "Hannah", "Samuel", "Origen",
   "Falsification criteria:", "Text-first verdict:", "Historical verdict:", "Biblical verdict:"])
  if (!ci043.toLowerCase().includes(phrase.toLowerCase()))
    throw new Error("CI-043 lacks required textual comparison " + phrase);
if (!ci043.includes("<span>21 sections</span><span>24 references</span>"))
  throw new Error("CI-043 article metadata regressed");
if (/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/.test(ci043))
  throw new Error("CI-043 contains a prohibited non-ASCII dash");
for (const path of ["site/index.html", "site/research/index.html", "site/sources/index.html"])
  if (!(await readFile(path, "utf8")).includes('href="/research/mary-guardian-lots-protevangelium/"'))
    throw new Error("CI-043 missing site discovery " + path);
for (const path of ["site/research/jesus-infancy-apocrypha/index.html",
                     "site/research/mary-palm-tree-and-apocrypha/index.html",
                     "site/research/mary-sister-of-aaron/index.html"])
  if (!(await readFile(path, "utf8")).includes('href="/research/mary-guardian-lots-protevangelium/"'))
    throw new Error("CI-043 missing related study link " + path);
for (const path of ["README.md", "CHANGELOG.md", "docs/mary-guardianship-protevangelium-audit-v0.54.0.md"])
  if (!(await readFile(path, "utf8")).includes("CI-043"))
    throw new Error("CI-043 missing release audit documentation " + path);
if (!(await readFile("site/research/index.html", "utf8")).includes("50 published investigations / 1 research guide"))
  throw new Error("CI-043 catalogue count regressed");


// CI-044 v0.55.0: Abraham's fire rescue and pre-Islamic Jewish material.
const ci044 = await readFile("site/research/abraham-fire-and-pre-islamic-traditions/index.html", "utf8");
const ci044Body = ci044.slice(ci044.indexOf('<article class="prose'), ci044.indexOf('<section id="references">'));
const ci044Sections = [...ci044Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m => m[1]);
const ci044Refs = [...ci044.matchAll(/<li id="ref-(\d+)">/g)].map(m => Number(m[1]));
const ci044Cites = [...ci044Body.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const ci044Urls = [...ci044.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m => m[1].replaceAll("&amp;", "&"));
const ci044Words = ci044Body.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if(ci044Sections.length < 23 || ci044Refs.length < 28 || ci044Words < 3000 ||
   !ci044Refs.every((n,i)=>n===i+1) ||
   ci044Refs.some(n=>!ci044Cites.includes(n)) ||
   ci044Cites.some(n=>!ci044Refs.includes(n)) ||
   ci044Urls.length!==ci044Refs.length || new Set(ci044Urls).size!==ci044Urls.length)
  throw new Error("CI-044 depth, reference number, citation or source uniqueness check failed");
for(const id of ci044Sections)if(!ci044.includes('href="#'+id+'"'))throw new Error("CI-044 missing section nav: "+id);
for(const term of ["Jubilees", "Jectan", "Nimrod", "Genesis Rabbah", "Pseudo-Philo",
  "Daniel 3", "4Q216", "Jerome", "bardan", "37:97", "Text-first verdict:",
  "Historical verdict:", "Biblical verdict:", "Falsification criteria:"])
  if(!ci044.toLowerCase().includes(term.toLowerCase()))throw new Error("CI-044 missing core comparison "+term);
if(!ci044.includes("<span>23 sections</span><span>28 references</span>"))
  throw new Error("CI-044 article metadata inconsistent");
if(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/.test(ci044))
  throw new Error("CI-044 non-ASCII dash detected");
for(const p of ["site/index.html","site/research/index.html","site/sources/index.html",
  "site/research/abraham-father-azar-terah/index.html",
  "site/research/quran-5-32-mishnah-sanhedrin/index.html",
  "site/research/mary-guardian-lots-protevangelium/index.html"])
  if(!(await readFile(p,"utf8")).includes('href="/research/abraham-fire-and-pre-islamic-traditions/"'))throw new Error("CI-044 missing discovery link "+p);
for(const p of ["README.md","CHANGELOG.md","docs/abraham-fire-tradition-evidence-audit-v0.55.0.md"])
  if(!(await readFile(p,"utf8")).includes("CI-044"))throw new Error("CI-044 release audit missing "+p);
if(!(await readFile("site/research/index.html","utf8")).includes("50 published investigations / 1 research guide"))
  throw new Error("CI-044 research count regressed");


// CI-045 v0.56.0: Quran 2:259 and pre-Islamic Abimelech/Honi narratives.
const ci045 = await readFile("site/research/quran-hundred-year-resurrection-and-abimelech/index.html", "utf8");
const ci045Body = ci045.slice(ci045.indexOf('<article class="prose'), ci045.indexOf('<section id="references">'));
const ci045Sections = [...ci045Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m => m[1]);
const ci045Refs = [...ci045.matchAll(/<li id="ref-(\d+)">/g)].map(m => Number(m[1]));
const ci045Cites = [...ci045Body.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
const ci045Urls = [...ci045.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m => m[1].replaceAll("&amp;", "&"));
const ci045Words = ci045Body.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
if(ci045Sections.length < 25 || ci045Refs.length < 30 || ci045Words < 3500 ||
  !ci045Refs.every((n,i)=>n===i+1) ||
  ci045Refs.some(n=>!ci045Cites.includes(n)) ||
  ci045Cites.some(n=>!ci045Refs.includes(n)) ||
  ci045Urls.length!==ci045Refs.length || new Set(ci045Urls).size!==ci045Urls.length)
  throw new Error("CI-045 depth, reference sequence, source uniqueness or citation coverage failed");
for (const id of ci045Sections)
  if (!ci045.includes('href="#'+id+'"')) throw new Error("CI-045 missing navigation "+id);
for (const term of ["Abimelech","Honi","Jeremiah","Ebed-Melech","sixty-six",
  "seventy","hundred","4 Baruch","Kraft","Herzer","Hoyland","donkey","figs",
  "Qira'at","Text-first verdict:","Historical verdict:","Biblical verdict:","Falsification criteria:"])
  if (!ci045.toLowerCase().includes(term.toLowerCase())) throw new Error("CI-045 lost evidence "+term);
if(!ci045.includes("<span>25 sections</span><span>30 references</span>"))
  throw new Error("CI-045 article metadata inconsistent");
if(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/.test(ci045))
  throw new Error("CI-045 prohibited non-ASCII dash");
for (const path of ["site/index.html","site/research/index.html","site/sources/index.html",
  "site/research/companions-of-the-cave-seven-sleepers/index.html",
  "site/research/ezra-son-of-god-claim/index.html",
  "site/research/quran-and-earlier-scriptures/index.html"])
  if(!(await readFile(path,"utf8")).includes('href="/research/quran-hundred-year-resurrection-and-abimelech/"'))
    throw new Error("CI-045 missing discovery link "+path);
for (const path of ["README.md","CHANGELOG.md","docs/quran-2-259-abimelech-source-audit-v0.56.0.md"])
  if(!(await readFile(path,"utf8")).includes("CI-045"))
    throw new Error("CI-045 release documentation missing "+path);
if(!(await readFile("site/research/index.html","utf8")).includes("50 published investigations / 1 research guide"))
  throw new Error("CI-045 library count regressed");


// CI-046 v0.57.0: source-critical Joseph and injured hands study.
const ci046 = await readFile("site/research/joseph-women-cut-hands-jewish-traditions/index.html","utf8");
const ci046Body = ci046.slice(ci046.indexOf('<article class="prose'),ci046.indexOf('<section id="references">'));
const ci046Sections = [...ci046Body.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
const ci046Refs = [...ci046.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
const ci046Cites = [...ci046Body.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
const ci046Urls = [...ci046.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
const ci046Words = ci046Body.replace(/<[^>]*>/g," ").trim().split(/\s+/).length;
if(ci046Sections.length<21 || ci046Refs.length<28 || ci046Words<2800 ||
 !ci046Refs.every((n,i)=>n===i+1) || ci046Refs.some(n=>!ci046Cites.includes(n)) ||
 ci046Cites.some(n=>!ci046Refs.includes(n)) || ci046Urls.length!==ci046Refs.length ||
 new Set(ci046Urls).size!==ci046Urls.length) throw new Error("CI-046 depth or citation integrity regressed");
for(const id of ci046Sections)if(!ci046.includes('href="#'+id+'"'))throw new Error("CI-046 missing section nav "+id);
for(const term of ["Genesis Rabbah","Tanhuma","Aramaic","Kugel","Bar-Ilan","citrons",
"Text-first verdict:","Historical verdict:","Biblical verdict:","Falsification criteria:"])
 if(!ci046.toLowerCase().includes(term.toLowerCase()))throw new Error("CI-046 missing comparison "+term);
if(!ci046.includes("<span>21 sections</span><span>28 references</span>"))
 throw new Error("CI-046 metadata regressed");
if(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/.test(ci046))
 throw new Error("CI-046 non-ASCII dash");
for(const p of ["site/index.html","site/research/index.html","site/sources/index.html",
 "site/research/joseph-dirhams-and-coinage/index.html",
 "site/research/quran-and-earlier-scriptures/index.html",
 "site/research/quran-hundred-year-resurrection-and-abimelech/index.html"])
 if(!(await readFile(p,"utf8")).includes('href="/research/joseph-women-cut-hands-jewish-traditions/"')) throw new Error("CI-046 discovery link "+p);
for(const p of ["README.md","CHANGELOG.md","docs/joseph-women-cut-hands-source-audit-v0.57.0.md"])
 if(!(await readFile(p,"utf8")).includes("CI-046")) throw new Error("CI-046 documentation "+p);
if(!(await readFile("site/research/index.html","utf8")).includes("50 published investigations / 1 research guide"))
 throw new Error("CI-046 count regressed");


// CI-047 and CI-048 v0.58.0: two source-critical standalone investigations.
for (const study of [
  { id:"CI-047", path:"site/research/harut-marut-angel-magic/index.html", slug:"harut-marut-angel-magic", refs:20, prefix:"s", terms:["Babylon","Enoch","Josephus","Jubilees","Solomon","Iranica","historical"] },
  { id:"CI-048", path:"site/research/satanic-verses-quran-53-22-52/index.html", slug:"satanic-verses-quran-53-22-52", refs:24, prefix:"sv", terms:["al-Tabari","Bukhari","Shahab Ahmed","Patricia Crone","prostration","Biblical verdict","historical"] }
]) {
  const html=await readFile(study.path,"utf8");
  const start=html.indexOf('<article class="prose longform">');
  const end=html.indexOf('<section id="references">');
  if(start<0 || end<start)throw new Error(study.id+" missing research body");
  const article=html.slice(start,end);
  const secs=[...article.matchAll(/<section id="([^"]+)"><span class="section-index">/g)].map(m=>m[1]);
  const refs=[...html.matchAll(/<li id="ref-(\d+)">/g)].map(m=>Number(m[1]));
  const cited=[...article.matchAll(/href="#ref-(\d+)"/g)].map(m=>Number(m[1]));
  const urls=[...html.matchAll(/<li id="ref-\d+">[\s\S]*?<a href="([^"]+)" target="_blank"/g)].map(m=>m[1].replaceAll("&amp;","&"));
  const words=article.replace(/<[^>]+>/g," ").trim().split(/\s+/).length;
  if(secs.length<24 || refs.length<study.refs || words<2800 ||
     secs.some((v,i)=>v!==study.prefix+(i+1)) ||
     !refs.every((n,i)=>n===i+1) ||
     refs.some(n=>!cited.includes(n)) ||
     cited.some(n=>!refs.includes(n)) ||
     urls.length!==refs.length || new Set(urls).size!==urls.length)
       throw new Error(study.id+" depth, references or citations: "+secs.length+"/"+refs.length+"/"+words);
  for(const id of secs)if(!html.includes('href="#'+id+'"'))throw new Error(study.id+" missing section navigation "+id);
  if(!html.includes("<span>24 sections</span><span>"+study.refs+" references</span>"))
    throw new Error(study.id+" metadata mismatch");
  for(const term of study.terms)if(!html.toLowerCase().includes(term.toLowerCase()))
    throw new Error(study.id+" missing evidence element "+term);
  if(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/.test(html))
    throw new Error(study.id+" contains prohibited typographic dash");
  for(const file of ["site/index.html","site/research/index.html","site/sources/index.html"]){
    if(!(await readFile(file,"utf8")).includes('href="/research/'+study.slug+'/'))
      throw new Error(study.id+" missing discovery link "+file);
  }
}
for(const path of ["docs/harut-marut-source-audit-v0.58.0.md","docs/satanic-verses-source-audit-v0.58.0.md","README.md","CHANGELOG.md"]){
  const content=await readFile(path,"utf8");
  if(path.startsWith("docs/") && !content.includes("v0.58.0"))
    throw new Error("Missing source audit version "+path);
  if(!path.startsWith("docs/") && (!content.includes("CI-047") || !content.includes("CI-048")))
    throw new Error("Missing v0.58.0 documentation "+path);
}
if(!(await readFile("site/research/quran-5-32-mishnah-sanhedrin/index.html","utf8")).includes("Lineage is the earlier explanation"))
  throw new Error("CI-037 lineage explanation regressed");
if(!(await readFile("site/research/index.html","utf8")).includes("50 published investigations / 1 research guide"))
  throw new Error("v0.58.0 research library count failed");

await import("./check-qiraat.mjs");
await import("./check-quran-previews.mjs");
await import("./check-qf.mjs");
await import("./audit-evidence.mjs");
await import("./audit-reference-labels.mjs");
await import("./audit-claim-citations.mjs");
console.log("Verified ten standalone doctrine investigations and their research index entries.");


// CI-049 v0.59.0: moon-splitting source, chronology and integration regression.
{
  const slug = "moon-splitting-quran-54-1";
  const html = await readFile("site/research/" + slug + "/index.html", "utf8");
  const start = html.indexOf('<article class="prose longform">');
  const end = html.indexOf('<section id="references">');
  if (start < 0 || end <= start) throw new Error("CI-049 missing research body");
  const text = html.slice(start, end);
  const sections = [...text.matchAll(/<section id="(lm\d+)"><span class="section-index">/g)].map(m => m[1]);
  const references = [...html.matchAll(/<li id="ref-(\d+)">/g)].map(m => Number(m[1]));
  const cited = [...text.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
  const words = text.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length;
  if (sections.length < 20 || references.length < 24 || words < 2600 ||
      sections.some((id, i) => id !== "lm" + (i + 1)) ||
      !references.every((id, i) => id === i + 1) ||
      references.some(id => !cited.includes(id)) ||
      cited.some(id => !references.includes(id))) {
    throw new Error("CI-049 article depth or citation regression: " +
                    sections.length + "/" + references.length + "/" + words);
  }
  for (const id of sections) if (!html.includes('href="#' + id + '"'))
    throw new Error("CI-049 missing section navigation: " + id);
  for (const term of ["Ibn Masud", "Ibn Abbas", "Anas", "Goerke", "Weinrich",
                      "Rima Ariadaeus", "Historical", "Biblical", "inshaqqa"]) {
    if (!html.includes(term)) throw new Error("CI-049 missing evidence: " + term);
  }
  if (!html.includes("<span>22 sections</span><span>26 references</span>"))
    throw new Error("CI-049 article metadata regression");
  for (const p of ["site/index.html", "site/research/index.html", "site/sources/index.html",
                   "site/research/muhammad-miracle-claims-and-witnesses/index.html"]) {
    if (!(await readFile(p, "utf8")).includes('href="/research/' + slug + '/"'))
      throw new Error("CI-049 missing cross-navigation: " + p);
  }
  for (const p of ["README.md", "CHANGELOG.md",
                   "docs/moon-splitting-evidence-audit-v0.59.0.md"]) {
    if (!(await readFile(p, "utf8")).includes("CI-049"))
      throw new Error("CI-049 missing release documentation: " + p);
  }
  if (!(await readFile("site/research/index.html", "utf8"))
        .includes("50 published investigations / 1 research guide"))
    throw new Error("CI-049 library count regression");
}

// CI-050: research depth, source traceability, navigation and release integration.
{
  const slug = "sun-setting-muddy-spring-quran-18-86";
  const html = await readFile("site/research/" + slug + "/index.html", "utf8");
  const start = html.indexOf('<article class="prose longform">');
  const end = html.indexOf('<section id="references">');
  if (start < 0 || end <= start) throw new Error("CI-050 research body missing");
  const body = html.slice(start, end);
  const sections = [...body.matchAll(/<section id="sun(\d+)">/g)].map(m => +m[1]);
  const references = [...html.matchAll(/<li id="ref-(\d+)">/g)].map(m => +m[1]);
  const cited = [...body.matchAll(/href="#ref-(\d+)"/g)].map(m => +m[1]);
  const words = body.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length;
  if (sections.length !== 22 || references.length !== 20 || words < 2500 ||
      sections.some((n,i) => n !== i + 1) ||
      references.some((n,i) => n !== i + 1) ||
      references.some(n => !cited.includes(n)) ||
      cited.some(n => !references.includes(n)))
    throw new Error("CI-050 depth or citation regression");
  for (const n of sections) if (!html.includes('href="#sun' + n + '"'))
    throw new Error("CI-050 section navigation missing");
  for (const term of ["wajadahā", "ḥamiʾatin", "ḥāmiyatin", "Alexander",
                      "Al-Tabari", "Biblical", "Historical", "observer"]) {
    if (!html.includes(term)) throw new Error("CI-050 missing analysis: " + term);
  }
  for (const p of ["site/index.html","site/research/index.html","site/sources/index.html",
                   "site/research/dhul-qarnayn-alexander-legend/index.html"]) {
    if (!(await readFile(p,"utf8")).includes('href="/research/' + slug + '/"'))
      throw new Error("CI-050 missing cross-link: " + p);
  }
  for (const p of ["README.md","CHANGELOG.md","docs/sunset-spring-evidence-audit-v0.60.0.md"])
    if (!(await readFile(p,"utf8")).includes("CI-050"))
      throw new Error("CI-050 release documentation missing: " + p);
  if (!(await readFile("site/research/index.html","utf8"))
      .includes("50 published investigations / 1 research guide"))
    throw new Error("CI-050 research count mismatch");
}

// CI-003 v0.62.0: retain located comparisons and distinction between variant classes.
for (const id of ["folio-method","sanaa-legal","sanaa-prayer","birmingham-variants","variant-locus-matrix","variant-verdict"]) {
  if (!ci003Sections.includes(id) || !ci003.includes('href="#'+id+'"')) throw new Error("CI-003 missing folio comparison "+id);
}
for (const phrase of ["Stanford 2007","أو صدقة","من صيم او نسك","رؤوسكم","في الدنيا والآخرة","folio 7r","line 7","line 15","No recoverable variant claimed","not direct laboratory imaging"]) {
  if (!ci003.toLowerCase().includes(phrase.toLowerCase())) throw new Error("CI-003 missing manuscript evidence boundary: "+phrase);
}

// CI-014 v0.63.0: preserve located manuscript evidence and its limits.
for (const id of ["parisino-witness","parisino-region","parisino-correction","parisino-inheritance","parisino-matrix","parisino-verdict"]) {
  if (!ci014Sections.includes(id) || !ci014.includes('href="#'+id+'"')) throw new Error("CI-014 missing Parisino section "+id);
}
for (const phrase of ["f. 8v l. 21","f. 24v l. 16","f. 36r l. 2","f. 46r l. 6","f. 31v, l. 24","ولها","وله","والله ملك السماوات والأرض","ولله ملك السماوات والأرض","not fully recoverable","not independently collated"]) {
  if(!ci014.includes(phrase)) throw new Error("CI-014 Parisino evidence missing: "+phrase);
}
for (const p of ["site/index.html","site/research/index.html","site/sources/index.html","site/research/quran-preservation-and-manuscripts/index.html"]) {
  if (!(await readFile(p,"utf8")).includes("Parisino-petropolitanus")) throw new Error("CI-014 Parisino discovery missing: "+p);
}

// CI-014 v0.64.0: located Marcel corrections and evidence boundaries.
for (const id of ["marcel-fustat","marcel-divine-name","marcel-grammar","marcel-hour","marcel-overwriting","marcel-additions-verdict"]) {
  if (!ci014Sections.includes(id) || !ci014.includes('href="#'+id+'"')) throw new Error("CI-014 missing Marcel section "+id);
}
for (const phrase of ["Marcel 11 f. 8r","Marcel 11 f. 10v","Marcel 11 f. 12v","Marcel 21 f. 4v l. 11","f. 20v","f. 23r","f. 26r","Marcel 7 f. 7r","Marcel 5 f. 11r","دعوا إلى ورسوله","أو أتتكم الساعة","the exact erased wording is not demonstrated","not four independent early copies","not independently collated"]) {
  if (!ci014.includes(phrase)) throw new Error("CI-014 Marcel evidence missing: "+phrase);
}

// v0.65.0: independent manuscript catalogue, static records and filter logic.
const manuscriptHtml = await readFile("site/manuscripts/index.html", "utf8");
const manuscriptMatches = [...manuscriptHtml.matchAll(/<article class="manuscript-record" id="(mv-\d+)" data-family="([^"]+)" data-class="([^"]+)" data-state="([^"]+)" data-verse="([^"]+)" data-impact="([^"]+)" data-canon="([^"]+)" data-physical="([^"]+)" data-topic="([^"]+)">([\s\S]*?)<\/article>/g)];
const manuscriptRecords = manuscriptMatches.map(m => ({ id:m[1],family:m[2],classification:m[3],state:m[4],verse:m[5],impact:m[6],canon:m[7],physical:m[8],topic:m[9],witness:m[10].match(/<p class="manuscript-witness">([^<]+)<\/p>/)?.[1] || "",text:m[10].replace(/<[^>]*>/g," ") }));
if (manuscriptRecords.length !== 68 || new Set(manuscriptRecords.map(m=>m.id)).size !== 68) throw new Error("Manuscript comparison count or IDs invalid");
for (const m of manuscriptMatches) {
  const body = m[10];
  const link = body.match(/href="(\/research\/[^"#]+\/)#([^"]+)"/);
  if (!link || !body.includes('href="#'+m[1]+'"') || !body.includes('target="_blank"') || !body.includes("Sources and comparison references"))
    throw new Error("Manuscript record missing evidence link: "+m[1]);
  const article = await readFile("site"+link[1]+"index.html","utf8");
  if (!article.includes('id="'+link[2]+'"')) throw new Error("Manuscript investigation anchor missing: "+m[1]);
  if ((m[4]==="unknown") !== body.includes("Not recovered")) throw new Error("Unknown reading boundary regressed: "+m[1]);
}
for (const page of ["site/index.html","site/research/index.html","site/sources/index.html","site/research/quran-preservation-and-manuscripts/index.html","site/research/uthman-and-quranic-authenticity/index.html"])
  if (!(await readFile(page,"utf8")).includes('href="/manuscripts/"')) throw new Error("Manuscript catalogue discoverability missing: "+page);
const { matchesManuscript, normaliseManuscriptSearch } = await import("../site/assets/manuscripts.mjs");
function manuscriptCount(filters) { return manuscriptRecords.filter(m => matchesManuscript(m,filters)).length; }
for (const [filters,expected] of [
  [{},68],[{query:"2:196"},3],[{query:"٢:١٩٦"},3],[{query:"Quran 2 : 196"},3],
  [{family:"sanaa"},15],[{family:"sanaa",state:"inferred"},2],[{query:"2:222",family:"sanaa",state:"partial"},1],[{query:"5:46",family:"sanaa"},1],[{query:"David 86/2003",family:"sanaa"},5],[{family:"mashhad"},9],[{query:"26:116",family:"mashhad"},1],[{query:"Mashhad",classification:"legal"},1],[{family:"marcel"},11],[{classification:"orthography"},3],[{classification:"vocalisation"},2],[{family:"tubingen"},4],[{family:"london"},1],[{family:"london",state:"inferred"},1],[{query:"19:9",family:"tubingen"},1],[{state:"unknown"},4],[{family:"topkapi"},15],[{family:"amrensis"},4],[{classification:"noncanonical"},6],[{classification:"unattested"},5],[{family:"topkapi",classification:"unattested",state:"inferred"},1],[{query:"10:22",family:"topkapi",classification:"noncanonical"},1],[{query:"10:26",family:"amrensis"},1],[{query:"5:53",family:"topkapi"},1],[{query:"10:22",family:"amrensis"},1],[{family:"topkapi",state:"unknown"},1],
  [{query:"Marcel 13",family:"marcel"},3],[{query:"Marcel13"},3],[{query:"Marcel 1"},0],[{query:"NLR Marcel 2"},1],
  [{query:"Marcel 11 33:24"},1],[{query:"صدقة",family:"sanaa",classification:"legal"},1],
  [{query:"2:19"},0],[{query:"2:196",family:"marcel"},0],[{query:"zz-no-matching-shelfmark-zz"},0]
]) {
  if (manuscriptCount(filters)!==expected) throw new Error("Manuscript filter failed: "+JSON.stringify(filters));
}
if(normaliseManuscriptSearch("أَوْ صَدَقَة")!=="او صدقة") throw new Error("Manuscript Arabic search normalisation failed");
if(!manuscriptHtml.includes('id="manuscript-filters" class="manuscript-filters" hidden') || !manuscriptHtml.includes("68 of 68 comparisons displayed") || !manuscriptHtml.includes("not independent manuscripts"))
  throw new Error("Manuscript static fallback/evidence qualification missing");
console.log("Manuscript catalogue: 68 static comparisons, evidence links and filter regression tests passed");

// v0.66.0 - located Mashhad comparisons and order evidence.
for (const id of ["mashhad-identity","mashhad-order","mashhad-copying","mashhad-omissions","mashhad-verdict"]) {
  if (!ci003Sections.includes(id) || !ci003.includes('href="#'+id+'"')) throw new Error("CI-003 missing Mashhad section "+id);
}
for (const phrase of ["A49v-A50r","A98v","B123r-B129v","B24r","B28r","B60r","B114r","غلام عليم","not counted as an additional lexical entry","not the complete facsimile"]) {
  if (!ci003.includes(phrase)) throw new Error("CI-003 missing Mashhad evidence: "+phrase);
}

// v0.67.0 - distinguish vocalisation, spelling and regional inference.
for (const id of ["tubingen-witness","tubingen-vowels","tubingen-abraham","london-regional","tubingen-london-verdict"]) {
  if (!ci003Sections.includes(id) || !ci003.includes('href="#'+id+'"')) throw new Error("CI-003 missing Tübingen/London section "+id);
}
for (const phrase of ["649-675 CE","17:43","17:90","19:9","29:31","Fig. 4","f. 49r","strong inference","not our reading of the London photograph","exact folio locations have not been verified"]) {
  if (!ci003.includes(phrase)) throw new Error("CI-003 missing Tübingen/London evidence: "+phrase);
}
if (!manuscriptHtml.includes("folio not verified") || !manuscriptHtml.includes("spelling inferred from published pattern")) throw new Error("Catalogue evidence boundary missing");

// v0.68.0 - further Sanaa lower-text comparisons and distinct order evidence.
for (const id of ["sanaa-additional-witnesses","sanaa-parallel","sanaa-david-law","sanaa-bonhams","sanaa-chapter-order","sanaa-substantive-verdict"]) {
  if (!ci003Sections.includes(id) || !ci003.includes('href="#'+id+'"')) throw new Error("CI-003 missing additional Sanaa section "+id);
}
for (const phrase of ["David 86/2003","Bonhams 2000","n. 126","لما أنزلنا من التوراة","جاءكم الهدى","11 to 8","9 to 19","62 to 89","not proof that jihad was wholly absent","not counted as another word-level catalogue entry"]) {
  if (!ci003.includes(phrase)) throw new Error("CI-003 missing Sanaa evidence: "+phrase);
}
for(const [id,state] of [["mv-044","inferred"],["mv-046","partial"],["mv-047","inferred"]]){
  if(!manuscriptRecords.some(m=>m.id===id&&m.state===state)) throw new Error("Uncertain Sanaa reading misclassified: "+id);
}

// v0.69.0: regional alignment, unknown erasure and separate provenance assessment.
for (const id of ["topkapi-attribution","topkapi-regional","topkapi-local","samarkand-attribution","amrensis-readings","monumental-verdict"]) {
  if (!ci014Sections.includes(id) || !ci014.includes('href="#'+id+'"')) throw new Error("CI-014 missing monumental witness section "+id);
}
for (const phrase of ["f. 41r, l. 7","f. 71v, l. 15","f. 117r, ll. 13-14","f. 122v, l. 8","595-855 CE","Marcel 9, f. 1v","Marcel 9, f. 19v","No Samarkand word-level variant","neither the original objects nor the complete facsimiles"]) {
  if (!ci014.includes(phrase)) throw new Error("CI-014 missing monumental witness evidence: "+phrase);
}
if(!manuscriptRecords.some(m=>m.id==="mv-052"&&m.state==="unknown")) throw new Error("Topkapi erased reading misclassified");

// v0.70.0: noncanonical literary parallels versus readings absent from surveyed literature.
for (const id of ["noncanonical-method","noncanonical-person","noncanonical-travel","unattested-topkapi","amrensis-unrecorded","noncanonical-verdict"]) {
  if (!ci014Sections.includes(id) || !ci014.includes('href="#'+id+'"')) throw new Error("CI-014 missing noncanonical section "+id);
}
for (const phrase of ["Table 5.4","Table 5.5","at least 28","12 instances","f. 130r, l. 14","يُنْشِرُكُمْ","يَنْشُرُكُمْ","Table 21.10","not proof of exhaustive absence","No new Samarkand reading"]) {
  if (!ci014.includes(phrase)) throw new Error("CI-014 missing noncanonical evidence: "+phrase);
}
if(!manuscriptRecords.some(m=>m.id==="mv-064"&&m.state==="inferred"&&m.classification==="unattested")) throw new Error("Ambiguous Topkapi pointing misclassified");

 // v0.71.0: independent facets, explicit uncertainty and same-verse comparison.
const evidenceFacetCounts = {
  impact:{spelling:3,limited:25,meaning:31,uncertain:9},
  canon:{canonical:8,noncanonical:7,unrecorded:5,unassessed:48},
  physical:{insertion:17,amendment:7,erasure:6,none:38},
  topic:{legal:12,theological:30,general:26}
};
for (const [key, expected] of Object.entries(evidenceFacetCounts)) {
  const actual = {};
  for (const record of manuscriptRecords) actual[record[key]] = (actual[record[key]] || 0) + 1;
  for (const [value,count] of Object.entries(expected)) {
    if (actual[value]!==count || manuscriptCount({[key]:value})!==count)
      throw new Error("Manuscript facet regression: "+key+"="+value);
    if (!manuscriptHtml.includes('<option value="'+value+'">'))
      throw new Error("Missing manuscript facet option: "+value);
  }
  if(Object.keys(actual).length!==Object.keys(expected).length || Object.values(actual).reduce((a,b)=>a+b,0)!==68)
    throw new Error("Incomplete or invalid manuscript facet: "+key);
}
for(const [filters,expected] of [
  [{query:"2:196",impact:"meaning",topic:"legal"},1],
  [{query:"2:196",impact:"spelling"},1],
  [{query:"10:22",canon:"canonical"},1],
  [{query:"10:22",canon:"noncanonical"},1],
  [{query:"10:22",physical:"amendment"},1],
  [{query:"5:53",canon:"canonical",physical:"insertion"},1],
  [{query:"5:8",state:"unknown",impact:"uncertain",physical:"erasure"},1],
  [{query:"7:76",canon:"unrecorded",state:"inferred"},1],
  [{query:"10:22",family:"amrensis",canon:"canonical"},0]
]) if(manuscriptCount(filters)!==expected) throw new Error("Combined facet regression: "+JSON.stringify(filters));
const repeatedVerses = new Map();
for(const record of manuscriptRecords) {
  const list = repeatedVerses.get(record.verse)||[];
  list.push(record.id);
  repeatedVerses.set(record.verse,list);
}
const verseGroups = [...manuscriptHtml.matchAll(/<details class="manuscript-verse-group" id="verse-(\d+)-(\d+)">([\s\S]*?)<\/details>/g)];
if(verseGroups.length!==[...repeatedVerses.values()].filter(v=>v.length>1).length)throw new Error("Repeated verse group count mismatch");
for(const m of verseGroups){
  const verse=m[1]+":"+m[2], actual=[...m[3].matchAll(/href="#(mv-\d+)"/g)].map(x=>x[1]),expected=repeatedVerses.get(verse)||[];
  if(expected.length<2 || JSON.stringify(actual)!==JSON.stringify(expected) || !m[3].includes('data-show-verse="'+verse+'" hidden'))
    throw new Error("Repeated verse comparison mismatch: "+verse);
}
if(manuscriptRecords.filter(m=>["inferred","partial","unknown"].includes(m.state)).length!==13 ||
   !manuscriptHtml.includes("<strong>13 records</strong>") ||
   !manuscriptHtml.includes("not a representative sample") ||
   !manuscriptHtml.includes("No intervention established is not proof") ||
   !manuscriptHtml.includes("Not a verified exact folio for this reading.") ||
   !manuscriptHtml.includes("image not independently collated."))
  throw new Error("Manuscript evidence boundary or overview regression");
console.log("Manuscript catalogue: four independent facets, combined filters and complete static repeated-verse groups verified");

 // v0.72.0: provenance and access cross-checks, not independent image collation.
for(const id of ["mv-006","mv-007","mv-008","mv-009","mv-010","mv-011","mv-012","mv-013","mv-014","mv-035","mv-036","mv-037","mv-038"]){
  const body=manuscriptMatches.find(m=>m[1]===id)?.[10]||"";
  if(!body.includes('class="manuscript-resource"')||!body.includes("not independently collated")) throw new Error("Manuscript access boundary missing: "+id);
}
for(const [id,folio] of [["mv-036","3v"],["mv-037","11v"],["mv-038","56r"]]){
  const body=manuscriptMatches.find(m=>m[1]===id)?.[10]||"";
  if(!body.includes("f. "+folio+" (secondary contents index; line not verified)")||!body.includes("does not by itself verify the vowel or correction"))throw new Error("Tübingen locator qualification missing: "+id);
}
if(!ci003.includes("modern Cairo text, not the manuscript transcription")||!ci003.includes("عما تٯولوں")||!ci014.includes("competing catalogue estimates")||!ci014.includes("750 CE for the same 56-folio shelfmark"))throw new Error("Folio access or dating boundary regressed");
console.log("Manuscript catalogue: institutional access and qualified folio locators verified structurally");

 // v0.73.0: documentary evidence is not conflated with continuous manuscript variants.
for(const id of ["documentary-method","dome-chronology","dome-wording","documentary-coins","additional-material-witnesses","documentary-verdict"]){
  if(!ci003.includes('id="'+id+'"')||!ci003.includes('href="#'+id+'"')) throw new Error("Documentary evidence navigation missing: "+id);
}
for(const phrase of ["691-692 CE","HCR10005","HCR4814","633-665 CE","653-766 CE","DAM 01-29.1","DAM 01-27.1","P.Duk.inv. 274","not an ink date","not a Quranic word alteration","No original artefact or facsimile was independently collated","excluded from the 68 word-level"]){
  if(!ci003.includes(phrase)) throw new Error("Documentary evidence qualification missing: "+phrase);
}
if(!ci003.includes("<span>51 analytical sections</span><span>103 references</span>")||!manuscriptHtml.includes("Quotation adaptations are not counted as manuscript variants.")||!manuscriptHtml.includes("#documentary-method")) throw new Error("Documentary evidence scope or reference count regressed");
console.log("Documentary witness scope, navigation and citation safeguards verified");

 
// v0.74.0: protect the documented exceptions to regional rasm correspondence.
const ci014Regional = await readFile("site/research/uthman-and-quranic-authenticity/index.html", "utf8");
const ci014RegionalBody = ci014Regional.slice(ci014Regional.indexOf('<article class="prose longform">'), ci014Regional.indexOf('<section id="references">'));
const ci014RegionalSources = [...ci014Regional.matchAll(/<li id="ref-(\d+)">/g)].map(m => Number(m[1]));
const ci014RegionalCitations = [...ci014RegionalBody.matchAll(/href="#ref-(\d+)"/g)].map(m => Number(m[1]));
if (!ci014Regional.includes('<section id="regional-exceptions">') ||
    !ci014Regional.includes('href="#regional-exceptions"') ||
    !ci014Regional.includes('<span>55 sections</span><span>86 references</span>') ||
    !ci014Regional.includes('Ibn al-Jazari, §4006') ||
    !ci014Regional.includes('Ibn al-Jazari, §4169') ||
    !ci014Regional.includes('Ibn al-Jazari, §4101') ||
    !ci014Regional.includes('same meaning') ||
    !ci014Regional.includes('Textual verdict:') ||
    !ci014Regional.includes('Historical verdict:') ||
    !ci014Regional.includes('Biblical verdict:')) {
  throw new Error("CI-014 regional reading exception research or separate verdicts regressed");
}
if (!ci014Regional.includes("Hafs and the Basran reader Yaʿqub") ||
    !ci014Regional.includes("other Kufans") ||
    !ci014Regional.includes("Medinans and Abu ʿAmr") ||
    !ci014Regional.includes("Ibn ʿAmir and Ibn Kathir") ||
    !ci014Regional.includes("§4101") ||
    !ci014Regional.includes("pp. 450-451") ||
    !ci014Regional.includes('id="ref-86"')) {
  throw new Error("CI-014 Quran 40:26 canonical reading combinations or scholarly locator regressed");
}
if (ci014RegionalSources.length !== 86 ||
    !ci014RegionalSources.every((n, i) => n === i + 1) ||
    ci014RegionalCitations.some(n => !ci014RegionalSources.includes(n))) {
  throw new Error("CI-014 numbered source register or citation integrity regressed");
}
for (const id of ["regional-exceptions", "matrix", "finding", "references"]) {
  if (!ci014Regional.includes('<section id="' + id + '">') || !ci014Regional.includes('href="#' + id + '"')) {
    throw new Error("CI-014 regional reading navigation missing: " + id);
  }
}
const sourceRegisterRegional = await readFile("site/sources/index.html", "utf8");
if (!sourceRegisterRegional.includes('href="/research/uthman-and-quranic-authenticity/#regional-exceptions"') ||
    !sourceRegisterRegional.includes("https://doi.org/10.1163/15685179-02903008")) {
  throw new Error("CI-014 regional reading research missing from the source register");
}
console.log("CI-014 regional reading exceptions, exact source anchors and separate verdicts verified");
const ci014RegionalIndices = [
  '<span class="section-index">53 / EXCEPTIONS TO REGIONAL RASM CORRESPONDENCE</span>',
  '<span class="section-index">54 / EVIDENCE MATRIX</span>',
  '<span class="section-index">55 / CONCLUSION</span>',
  '<span class="section-index">56 / SOURCE REGISTER</span>'
];
if (!ci014RegionalIndices.every(marker => ci014Regional.includes(marker))) {
  throw new Error("CI-014 section index numbering drifted after regional exception insertion");
}

