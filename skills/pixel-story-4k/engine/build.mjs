#!/usr/bin/env node
/* build.mjs — « Pixel Story 4K »: story.json + the voiceover → a HyperFrames project (index.html) ready to render.
 *   node build.mjs <story.json>            → <dir>/film/index.html  (the animation, scenes cut on the voiceover's words)
 *   node build.mjs <story.json> --sheet    → <dir>/sheet/index.html (the character sheet: every cast member and every set)
 * Word times: <dir>/words.json if it exists ([{ text, start, end }] or whisper / hyperframes JSON), else it runs
 * `npx hyperframes transcribe <voice> --json` once and keeps the result in words.json.
 * Then: npx hyperframes snapshot --at 1 <dir>/sheet   |   npx hyperframes render <dir>/film -o <dir>/film.mp4
 * MIT licence. */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const storyPath = path.resolve(process.argv[2] || "story.json");
const SHEET = process.argv.includes("--sheet");
const dir = path.dirname(storyPath);
const story = JSON.parse(fs.readFileSync(storyPath, "utf8"));
const SIZE = story.size === "1080p" ? [1920, 1080] : [3840, 2160];
const SCALE = SIZE[0] / 480;
const FPS = story.fps || 30;

function die(msg) { console.error("pixel-story: " + msg); process.exit(1); }
function norm(s) { return String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, " ").trim(); }

/* ---- word times ---- */
function loadWords() {
  const wp = path.join(dir, "words.json");
  if (!fs.existsSync(wp)) {
    const voice = path.join(dir, story.voice || "voice.mp3");
    if (!fs.existsSync(voice)) die("no voiceover at " + voice);
    console.log("transcribing the voiceover (once)…");
    const out = execFileSync("npx", ["--yes", "hyperframes", "transcribe", voice, "--json"], { cwd: dir, encoding: "utf8", maxBuffer: 1 << 26 });
    fs.writeFileSync(wp, out);
  }
  let raw = JSON.parse(fs.readFileSync(wp, "utf8"));
  if (raw && raw.transcriptPath && fs.existsSync(raw.transcriptPath)) raw = JSON.parse(fs.readFileSync(raw.transcriptPath, "utf8"));
  else if (raw && raw.ok && fs.existsSync(path.join(dir, "transcript.json"))) raw = JSON.parse(fs.readFileSync(path.join(dir, "transcript.json"), "utf8"));
  let list = Array.isArray(raw) ? raw : raw.words || raw.result?.words || (raw.segments || []).flatMap((s) => s.words || []) || [];
  if (!list.length && raw.transcript) list = raw.transcript.words || [];
  return list.map((w) => ({ w: norm(w.text ?? w.word ?? w.w ?? ""), t0: +(w.start ?? w.t0 ?? 0), t1: +(w.end ?? w.t1 ?? 0) })).filter((w) => w.w);
}
function audioDuration(file) {
  try { return parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" })); } catch { return null; }
}

/* find a phrase (1–4 words) in the word list at or after index `from`; returns the index of its first word */
function find(words, phrase, from) {
  const p = norm(phrase).split(" ").filter(Boolean);
  for (let i = Math.max(0, from); i <= words.length - p.length; i++) {
    let ok = true;
    for (let k = 0; k < p.length; k++) if (!words[i + k].w.replace(/'/g, "").startsWith(p[k].replace(/'/g, ""))) { ok = false; break; }
    if (ok) return i;
  }
  return -1;
}

function html(body, script, w, h, dur) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${w}, height=${h}" />
<title>${(story.title || "Pixel Story").replace(/</g, "")}</title>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<script src="pixelkit.js"></script>
<style>
  body { margin: 0; background: #1b1420; }
  #root { position: relative; width: 100%; height: 100%; overflow: hidden; background: #1b1420; }
  .scene { position: absolute; inset: 0; overflow: hidden; }
  canvas.pk { image-rendering: pixelated; }
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-width="${w}" data-height="${h}" data-duration="${dur.toFixed(3)}" data-fps="${FPS}">
${body}
</div>
<script>
${script}
</script>
</body>
</html>
`;
}

const outDir = path.join(dir, SHEET ? "sheet" : "film");
fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(path.join(HERE, "pixelkit.js"), path.join(outDir, "pixelkit.js"));

if (SHEET) {
  /* the character sheet: a 3-second still page, every cast member drawn big with its name, then the sets */
  const sheet = { scale: SCALE, cast: story.cast || {}, ids: Object.keys(story.cast || {}), sets: [...new Set((story.scenes || []).map((s) => (s.set || "plain") + "|" + (s.time || "day")))] };
  const script = `
const S = ${SCALE}, sheet = ${JSON.stringify(sheet)};
const root = document.getElementById("root");
const W = 480, H = 270, c = document.createElement("canvas"); c.width = W; c.height = H; c.className = "pk";
c.style.cssText = "position:absolute;left:0;top:0;width:" + W * S + "px;height:" + H * S + "px;image-rendering:pixelated";
const x = c.getContext("2d");
x.fillStyle = "#1e1836"; x.fillRect(0, 0, W, H);
PK.text(x, ${JSON.stringify((story.title || "STORY").toUpperCase())} + " - CAST SHEET", 10, 8, "#ffe25a", { scale: 1, outline: "#000000" });
let cx = 10, cy = 24, rowH = 0;
sheet.ids.forEach((id) => {
  const spec = sheet.cast[id] || {};
  const sp = spec.kind === "camel" || spec.kind === "horse" ? PK.animal(spec.kind, spec) : PK.human(spec);
  const k = 2, label = String(spec.name || id.replace(/_/g, " ")).toUpperCase(), bw = Math.max(sp.w * k, PK.textWidth(label)) + 8, bh = sp.h * k + 14;
  if (cx + bw > W - 6) { cx = 10; cy += rowH + 6; rowH = 0; }
  x.fillStyle = "#2c2550"; x.fillRect(cx - 3, cy - 2, bw, bh + 2);
  x.imageSmoothingEnabled = false; x.drawImage(sp.frames[0], cx - 3 + Math.round((bw - sp.w * k) / 2), cy, sp.w * k, sp.h * k);
  PK.text(x, label, cx - 3 + Math.round((bw - PK.textWidth(label)) / 2), cy + sp.h * k + 4, "#ffffff");
  cx += bw + 4; rowH = Math.max(rowH, bh);
});
cx = 10; cy = Math.max(cy + rowH + 8, H - 54);
sheet.sets.slice(0, 6).forEach((s) => {
  const [set, time] = s.split("|"), b = document.createElement("canvas"); b.width = W; b.height = H; (PK.SETS[set] || PK.SETS.plain)(b.getContext("2d"), { time, seed: 7 });
  x.drawImage(b, cx, cy, 72, 40); PK.text(x, set + " " + time, cx, cy + 43, "#c8c0e8"); cx += 78;
});
root.appendChild(c);
window.__timelines["main"] = gsap.timeline({ paused: true });`;
  fs.writeFileSync(path.join(outDir, "index.html"), html("", script, SIZE[0], SIZE[1], 3));
  console.log("character sheet → " + path.join(outDir, "index.html") + "\nsnapshot: npx hyperframes snapshot --at 1 " + outDir);
  process.exit(0);
}

/* ---- the film ---- */
const words = loadWords();
if (!words.length) die("no words in words.json");
const voiceFile = story.voice || "voice.mp3";
fs.copyFileSync(path.join(dir, voiceFile), path.join(outDir, path.basename(voiceFile)));
if (story.music) fs.copyFileSync(path.join(dir, story.music), path.join(outDir, path.basename(story.music)));
const voiceDur = audioDuration(path.join(dir, voiceFile)) || words[words.length - 1].t1;
const total = voiceDur + (story.tail ?? 0.6);   // the film holds its last frame a moment after the voice ends
let cursor = 0;
const T = (anchor, fallback) => {
  if (anchor == null) return fallback;
  if (typeof anchor === "number") return anchor;
  const i = find(words, anchor, cursor);
  if (i < 0) { console.warn(`  anchor not found after word ${cursor}: « ${anchor} » — using ${fallback?.toFixed?.(2)}`); return fallback; }
  return words[i].t0;
};
const scenes = (story.scenes || []).map((sc, si) => {
  const i = si === 0 ? 0 : find(words, sc.start || "", cursor);
  if (si > 0 && i < 0) die(`scene ${si + 1}: start « ${sc.start} » not found in the voiceover after word ${cursor}`);
  const t0 = si === 0 ? 0 : Math.max(0, words[i].t0 - 0.08);
  cursor = si === 0 ? 0 : i;
  return { ...sc, t0, _i: cursor };
});
scenes.forEach((sc, si) => { sc.t1 = si + 1 < scenes.length ? scenes[si + 1].t0 : total; });
/* anchors inside each scene resolve within its own words */
scenes.forEach((sc) => {
  cursor = sc._i;
  if (sc.titleAt) sc.titleAt = T(sc.titleAt, sc.t0 + 0.05);
  (sc.tags || []).forEach((g) => { if (g.at) g.t = T(g.at, null); });
  if (sc.bubble && sc.bubble.at) sc.bubble.t = T(sc.bubble.at, null);
  if (sc.list) { if (sc.list.at) sc.list.t = T(sc.list.at, null); (sc.list.items || []).forEach((it) => { if (it.at) it.t = T(it.at, null); }); if (sc.list.strikeAt) sc.list.strikeAt = T(sc.list.strikeAt, null); }
  (sc.actors || []).forEach((a) => {
    if (typeof a.startAt === "string") { const t = T(a.startAt, null); if (t != null) a.start = t - sc.t0; }
    if (typeof a.popAt === "string") { const t = T(a.popAt, null); if (t != null) a.popAt = t - sc.t0; }
  });
});
const film = { scale: SCALE, actorScale: story.actorScale, cast: story.cast || {}, scenes: scenes.map(({ _i, start, ...s }) => s) };
const body = [
  `<audio id="voice" src="${path.basename(voiceFile)}" data-start="0" data-duration="${voiceDur.toFixed(3)}" data-track-index="20"></audio>`,
  story.music ? `<audio id="music" src="${path.basename(story.music)}" data-start="0" data-duration="${total.toFixed(3)}" data-track-index="21" data-volume="${story.musicVolume ?? 0.12}"></audio>` : "",
  ...scenes.map((sc, si) => `<section class="scene clip" data-scene="${si}" data-start="${sc.t0.toFixed(3)}" data-duration="${(sc.t1 - sc.t0).toFixed(3)}" data-track-index="1"></section>`)
].join("\n");
const script = `const story = ${JSON.stringify(film)};
const tl = gsap.timeline({ paused: true });
PK.buildFilm(document.getElementById("root"), story, tl);
window.__timelines["main"] = tl;`;
fs.writeFileSync(path.join(outDir, "index.html"), html(body, script, SIZE[0], SIZE[1], total));
console.log(`film → ${path.join(outDir, "index.html")}  (${scenes.length} scenes, ${total.toFixed(1)} s, ${SIZE.join("×")})`);
scenes.forEach((s, i) => console.log(`  ${String(i + 1).padStart(2)} ${s.t0.toFixed(2).padStart(6)}–${s.t1.toFixed(2).padStart(6)}  ${s.set}/${s.time || "day"}  ${s.title || ""}`));
console.log("render: npx hyperframes render " + outDir + " -o " + path.join(dir, "film.mp4"));
