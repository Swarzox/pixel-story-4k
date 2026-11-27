/* pixelkit.js — the drawing kit of the « Pixel Story 4K » Claude plugin.
 * Everything is drawn in code on a 480 × 270 logical grid and shown pixel-sharp (image-rendering: pixelated) at 8× (3840 × 2160)
 * or 4× (1920 × 1080). No image file, no font file: sprites, sets and the 5 × 7 letters are all drawn here.
 * Deterministic: every random detail comes from a seeded generator; motion is added to ONE paused GSAP timeline by
 * PK.buildFilm(), so HyperFrames can seek any frame. MIT licence. */
(function () {
  "use strict";
  var PK = (window.PK = {});
  var W = (PK.W = 480), H = (PK.H = 270);

  /* ---------- small helpers ---------- */
  function cvs(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function P(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function rgb(h) { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join(""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function hex(a) { return "#" + a.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? "0" : "") + v.toString(16); }).join(""); }
  function shade(c, f) { var a = rgb(c); return hex(a.map(function (v) { return f < 0 ? v * (1 + f) : v + (255 - v) * f; })); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s += 0x6d2b79f5; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  PK.shade = shade; PK.mix = mix; PK.rng = rng;

  /* draw an ASCII template: rows of characters, each mapped to a colour by pal (".": transparent) */
  function tpl(ctx, rows, pal, ox, oy, flip) {
    var w = rows[0].length;
    for (var y = 0; y < rows.length; y++) for (var x = 0; x < rows[y].length; x++) {
      var k = rows[y][x]; if (k === "." || k === " " || !pal[k]) continue;
      P(ctx, ox + (flip ? w - 1 - x : x), oy + y, pal[k]);
    }
  }
  PK.tpl = tpl;
  /* 1-px dark outline around every opaque pixel (the sprites' « ink line ») */
  function outline(c, col) {
    var w = c.width, h = c.height, x = c.getContext("2d"), d = x.getImageData(0, 0, w, h).data, o = x.createImageData(w, h), od = o.data;
    var oc = rgb(col || "#1b1420");
    for (var y = 0; y < h; y++) for (var xx = 0; xx < w; xx++) {
      var i = (y * w + xx) * 4; if (d[i + 3] > 0) continue;
      var near = false;
      for (var dy = -1; dy <= 1 && !near; dy++) for (var dx = -1; dx <= 1 && !near; dx++) { if (Math.abs(dx) + Math.abs(dy) !== 1) continue; var X = xx + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && d[(Y * w + X) * 4 + 3] > 0) near = true; }
      if (near) { od[i] = oc[0]; od[i + 1] = oc[1]; od[i + 2] = oc[2]; od[i + 3] = 255; }
    }
    var t = cvs(w, h), tx = t.getContext("2d"); tx.putImageData(o, 0, 0); x.drawImage(t, 0, 0);
    return c;
  }
  PK.outline = outline;

  /* ---------- 5 × 7 pixel font ---------- */
  var G = {
    A: ["01110","10001","10001","11111","10001","10001","10001"], B: ["11110","10001","10001","11110","10001","10001","11110"],
    C: ["01110","10001","10000","10000","10000","10001","01110"], D: ["11110","10001","10001","10001","10001","10001","11110"],
    E: ["11111","10000","10000","11110","10000","10000","11111"], F: ["11111","10000","10000","11110","10000","10000","10000"],
    G: ["01110","10001","10000","10111","10001","10001","01111"], H: ["10001","10001","10001","11111","10001","10001","10001"],
    I: ["01110","00100","00100","00100","00100","00100","01110"], J: ["00111","00010","00010","00010","00010","10010","01100"],
    K: ["10001","10010","10100","11000","10100","10010","10001"], L: ["10000","10000","10000","10000","10000","10000","11111"],
    M: ["10001","11011","10101","10101","10001","10001","10001"], N: ["10001","10001","11001","10101","10011","10001","10001"],
    O: ["01110","10001","10001","10001","10001","10001","01110"], P: ["11110","10001","10001","11110","10000","10000","10000"],
    Q: ["01110","10001","10001","10001","10101","10010","01101"], R: ["11110","10001","10001","11110","10100","10010","10001"],
    S: ["01111","10000","10000","01110","00001","00001","11110"], T: ["11111","00100","00100","00100","00100","00100","00100"],
    U: ["10001","10001","10001","10001","10001","10001","01110"], V: ["10001","10001","10001","10001","10001","01010","00100"],
    W: ["10001","10001","10001","10101","10101","10101","01010"], X: ["10001","10001","01010","00100","01010","10001","10001"],
    Y: ["10001","10001","01010","00100","00100","00100","00100"], Z: ["11111","00001","00010","00100","01000","10000","11111"],
    "0": ["01110","10011","10101","10101","10101","11001","01110"], "1": ["00100","01100","00100","00100","00100","00100","01110"],
    "2": ["01110","10001","00001","00010","00100","01000","11111"], "3": ["11110","00001","00001","01110","00001","00001","11110"],
    "4": ["00010","00110","01010","10010","11111","00010","00010"], "5": ["11111","10000","11110","00001","00001","10001","01110"],
    "6": ["00110","01000","10000","11110","10001","10001","01110"], "7": ["11111","00001","00010","00100","01000","01000","01000"],
    "8": ["01110","10001","10001","01110","10001","10001","01110"], "9": ["01110","10001","10001","01111","00001","00010","01100"],
    ".": ["00000","00000","00000","00000","00000","01100","01100"], ",": ["00000","00000","00000","00000","01100","00100","01000"],
    "!": ["00100","00100","00100","00100","00100","00000","00100"], "?": ["01110","10001","00001","00010","00100","00000","00100"],
    "'": ["00100","00100","01000","00000","00000","00000","00000"], ":": ["00000","01100","01100","00000","01100","01100","00000"],
    "-": ["00000","00000","00000","11111","00000","00000","00000"], "~": ["00000","00000","01000","10101","00010","00000","00000"],
    "&": ["01100","10010","10100","01000","10101","10010","01101"], "$": ["00100","01111","10100","01110","00101","11110","00100"],
    "/": ["00001","00010","00010","00100","01000","01000","10000"], "#": ["01010","01010","11111","01010","11111","01010","01010"],
    "+": ["00000","00100","00100","11111","00100","00100","00000"], "%": ["11001","11010","00010","00100","01000","01011","10011"],
    " ": ["00000","00000","00000","00000","00000","00000","00000"], "…": ["00000","00000","00000","00000","00000","00000","10101"]
  };
  PK.textWidth = function (s, sc) { sc = sc || 1; return Math.max(0, String(s).length * 6 - 1) * sc; };
  /* text drawn pixel by pixel, optional 1-px outline (drawn first, around every lit pixel) */
  PK.text = function (ctx, s, x, y, color, o) {
    o = o || {}; var sc = o.scale || 1; s = String(s).toUpperCase();
    function glyphs(cb) { for (var i = 0; i < s.length; i++) { var g = G[s[i]] || G["?"]; for (var r = 0; r < 7; r++) for (var c = 0; c < 5; c++) if (g[r][c] === "1") cb(x + (i * 6 + c) * sc, y + r * sc); } }
    if (o.shadow) glyphs(function (px, py) { R(ctx, px + sc, py + sc, sc, sc, o.shadow); });
    if (o.outline) glyphs(function (px, py) { for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) R(ctx, px + dx * sc, py + dy * sc, sc, sc, o.outline); });
    glyphs(function (px, py) { R(ctx, px, py, sc, sc, color); });
  };

  /* ---------- characters ---------- */
  /* A person: 16 × 24 logical px, front 3/4 view, 4 walk frames + 1 « arms up » frame. spec keys (all optional):
   * skin, hair, hairStyle (short|long|bald|bun|ponytail), beard (none|short|long), hat (none|turban|fur|crown|helmet|cap|hood|headscarf),
   * hatColor, outfit, accent, pants, robe (true = long robe), cape (colour), shoes, glasses (true), pajamas (true). */
  PK.human = function (spec) {
    spec = spec || {};
    var skin = spec.skin || "#e8b48a", hair = spec.hair || "#3a2416", out = spec.outfit || "#3b6fb6", acc = spec.accent || shade(out, -0.35);
    var pants = spec.pants || "#3a3f55", shoes = spec.shoes || "#2a2020", robe = !!spec.robe;
    var frames = [];
    for (var f = 0; f < 5; f++) {
      var c = cvs(18, 30), x = c.getContext("2d"); x.translate(1, 5);
      var bob = f === 1 || f === 3 ? 1 : 0, up = f === 4;
      if (spec.cape) R(x, 3, 9 + bob, 10, robe ? 13 : 11, spec.cape);
      /* legs / feet */
      if (!robe) {
        var lA = f === 1 ? -1 : f === 3 ? 1 : 0;
        R(x, 5 + lA, 17, 2, 5, pants); R(x, 9 - lA, 17, 2, 5, pants);
        R(x, 5 + lA - (f === 1 ? 1 : 0), 22, 3, 2, shoes); R(x, 9 - lA, 22, 3, 2, shoes);
      } else {
        R(x, 4, 16 + bob, 8, 6 - bob, out); R(x, 4, 21, 8, 1, shade(out, -0.25));
        var fa = f === 1 ? 1 : 0, fb = f === 3 ? 1 : 0;
        R(x, 4 + fa, 22, 3, 2, shoes); R(x, 9 - fb, 22, 3, 2, shoes);
      }
      /* torso */
      R(x, 4, 10 + bob, 8, 7, out); R(x, 4, 10 + bob, 8, 1, shade(out, 0.15));
      R(x, 4, 15 + bob, 8, 1, acc); /* belt / sash */
      if (spec.pajamas) { for (var py = 11; py < 16; py += 2) R(x, 4, py + bob, 8, 1, shade(out, 0.25)); }
      R(x, 7, 10 + bob, 2, 1, shade(skin, -0.1)); /* neck opening */
      /* arms */
      var swing = f === 1 ? 1 : f === 3 ? -1 : 0;
      if (up) { R(x, 2, 5 + bob, 2, 6, out); R(x, 12, 5 + bob, 2, 6, out); R(x, 2, 4 + bob, 2, 1, skin); R(x, 12, 4 + bob, 2, 1, skin); }
      else { R(x, 2, 11 + bob + swing, 2, 5, shade(out, -0.12)); R(x, 12, 11 + bob - swing, 2, 5, shade(out, -0.12)); R(x, 2, 16 + bob + swing, 2, 1, skin); R(x, 12, 16 + bob - swing, 2, 1, skin); }
      /* head */
      var hy = 2 + bob;
      R(x, 5, hy + 1, 6, 7, skin); R(x, 4, hy + 3, 1, 3, skin); R(x, 11, hy + 3, 1, 3, skin);
      R(x, 5, hy + 7, 6, 1, shade(skin, -0.15));
      P(x, 6, hy + 4, "#1b1420"); P(x, 9, hy + 4, "#1b1420"); /* eyes */
      if (spec.glasses) { R(x, 5, hy + 4, 3, 1, "#202020"); R(x, 8, hy + 4, 3, 1, "#202020"); P(x, 6, hy + 4, "#9fd3ff"); P(x, 9, hy + 4, "#9fd3ff"); }
      P(x, 7, hy + 6, shade(skin, -0.3)); P(x, 8, hy + 6, shade(skin, -0.3)); /* mouth */
      /* hair */
      var hs = spec.hairStyle || "short";
      if (hs !== "bald") { R(x, 5, hy, 6, 2, hair); R(x, 4, hy + 1, 1, 3, hair); R(x, 11, hy + 1, 1, 3, hair); }
      if (hs === "long") { R(x, 4, hy + 1, 1, 8, hair); R(x, 11, hy + 1, 1, 8, hair); }
      if (hs === "bun") R(x, 7, hy - 2, 3, 2, hair);
      if (hs === "ponytail") R(x, 11, hy + 2, 2, 5, hair);
      /* beard */
      if (spec.beard === "short") { R(x, 5, hy + 6, 6, 2, hair); P(x, 7, hy + 6, shade(skin, -0.3)); P(x, 8, hy + 6, shade(skin, -0.3)); }
      if (spec.beard === "long") { R(x, 5, hy + 6, 6, 3, hair); R(x, 6, hy + 9, 4, 2, hair); P(x, 7, hy + 6, shade(skin, -0.3)); P(x, 8, hy + 6, shade(skin, -0.3)); }
      if (spec.beard === "mustache") R(x, 6, hy + 5, 4, 1, hair);
      /* hats */
      var hc = spec.hatColor || "#e8e2d0";
      if (spec.hat === "turban") { R(x, 4, hy - 2, 8, 4, hc); R(x, 4, hy, 8, 1, shade(hc, -0.2)); P(x, 7, hy - 1, spec.accent || "#c03030"); }
      if (spec.hat === "fur") { R(x, 3, hy - 1, 10, 3, "#7a5230"); R(x, 3, hy - 1, 10, 1, "#9a7048"); R(x, 5, hy - 4, 6, 3, hc); P(x, 7, hy - 5, "#d8a040"); P(x, 8, hy - 5, "#d8a040"); }
      if (spec.hat === "crown") { R(x, 5, hy - 2, 6, 2, "#e8b830"); P(x, 5, hy - 3, "#e8b830"); P(x, 7, hy - 3, "#e8b830"); P(x, 8, hy - 3, "#e8b830"); P(x, 10, hy - 3, "#e8b830"); P(x, 7, hy - 1, "#d03040"); }
      if (spec.hat === "helmet") { R(x, 4, hy - 2, 8, 3, "#8a8f98"); R(x, 4, hy - 2, 8, 1, "#b8bec8"); P(x, 7, hy - 4, "#8a8f98"); P(x, 8, hy - 4, "#8a8f98"); R(x, 7, hy - 3, 2, 1, "#8a8f98"); }
      if (spec.hat === "cap") { R(x, 5, hy - 1, 6, 2, hc); R(x, 10, hy + 1, 3, 1, shade(hc, -0.2)); }
      if (spec.hat === "hood") { R(x, 4, hy - 1, 8, 2, hc); R(x, 3, hy, 1, 8, hc); R(x, 12, hy, 1, 8, hc); }
      if (spec.hat === "headscarf") { R(x, 4, hy - 1, 8, 3, hc); R(x, 3, hy + 1, 2, 8, hc); R(x, 11, hy + 1, 2, 8, hc); }
      x.setTransform(1, 0, 0, 1, 0, 0); frames.push(outline(c));
    }
    return { w: 18, h: 30, frames: frames };
  };

  var CAMEL = [
    "..........................", ".........oo...............", "........oooo..............", ".......oooooo.............",
    "......oooooooo.........oo.", ".....oooooooooo.......oooo", "....oooooooooooo......ooEo", "...oooooooooooooo.....oooo",
    "..oooooooooooooooo...oooo.", "..ooooooooooooooooooooo...", "..oooooooooooooooooooo....", "...oooooooooooooooo.......",
    "...ooo.ooo....ooo.ooo.....", "...oo...oo....oo...oo.....", "...oo...oo....oo...oo.....", "...oo...oo....oo...oo.....",
    "...dd...dd....dd...dd....."];
  var HORSE = [
    "......................oo..", ".....................oooo.", "....................ooEoo.", "...................ooooooo",
    "..mmmmmmmmmmmmmmmmmooo....", ".mooooooooooooooooooo.....", "mooooooooooooooooooo......", "mooooooooooooooooooo......",
    ".ooooooooooooooooooo......", "..ooooooooooooooooo.......", "..oo.oo.......oo.oo.......", "..oo..oo......oo..oo......",
    "..oo..oo......oo..oo......", "..dd..dd......dd..dd......"];
  function legFrames(rows, legRow, f) { if (f % 2 === 0) return rows; return rows.map(function (r, i) { return i >= legRow ? r.replace(/oo\.\.\.oo/g, ".oo.oo..").replace(/oo\.\.oo/g, ".oooo..") : r; }); }
  /* animals: camel / horse, facing right, 2-frame walk; spec.color, spec.load (silk|silver|furs|none), spec.rider (a human spec) */
  PK.animal = function (kind, spec) {
    spec = spec || {}; var rows = kind === "horse" ? HORSE : CAMEL, col = spec.color || (kind === "horse" ? "#6b4428" : "#c8955a");
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var c = cvs(28, kind === "horse" ? 28 : 30), x = c.getContext("2d"), oy = kind === "horse" ? 12 : 11; x.translate(1, 1);
      tpl(x, legFrames(rows, kind === "horse" ? 10 : 12, f), { o: col, m: shade(col, -0.45), d: shade(col, -0.5), E: "#1b1420" }, 0, oy);
      R(x, 2, oy + (kind === "horse" ? 5 : 9), 18, 1, shade(col, 0.18));
      if (spec.load && spec.load !== "none") {
        var lc = { silk: ["#c03050", "#e8c040"], silver: ["#c8ccd6", "#8a90a0"], furs: ["#7a5230", "#a87a50"] }[spec.load] || ["#a0603a", "#e0b060"];
        R(x, 5, oy + 1, 9, 5, lc[0]); R(x, 5, oy + 3, 9, 1, lc[1]); R(x, 7, oy - 1, 5, 2, shade(lc[0], 0.2));
      }
      if (spec.rider) { var hm = PK.human(spec.rider).frames[0]; x.drawImage(hm, 0, 0, 18, 21, 4, oy - 19, 18, 21); }
      x.setTransform(1, 0, 0, 1, 0, 0); frames.push(outline(c));
    }
    return { w: 28, h: kind === "horse" ? 28 : 30, frames: frames };
  };

  /* ---------- props (small things placed in a scene) ---------- */
  PK.prop = function (name, o) {
    o = o || {}; var c, x;
    switch (name) {
      case "chest": c = cvs(16, 12); x = c.getContext("2d"); R(x, 0, 3, 16, 9, "#7a4a24"); R(x, 0, 3, 16, 2, "#9a6434"); R(x, 0, 7, 16, 1, "#d8a040"); R(x, 7, 6, 2, 3, "#e8c050"); R(x, 2, 1, 12, 2, "#e8c050"); break;
      case "coins": c = cvs(14, 8); x = c.getContext("2d"); [[0, 4], [4, 2], [8, 4], [3, 5], [7, 1]].forEach(function (p) { R(x, p[0], p[1], 5, 3, "#e8b830"); R(x, p[0] + 1, p[1], 3, 1, "#ffe080"); }); break;
      case "scroll": c = cvs(14, 10); x = c.getContext("2d"); R(x, 2, 1, 10, 8, "#efe0b8"); R(x, 0, 0, 2, 10, "#b88a50"); R(x, 12, 0, 2, 10, "#b88a50"); for (var i = 3; i < 8; i += 2) R(x, 4, i, 6, 1, "#a08a68"); break;
      case "yurt": c = cvs(40, 26); x = c.getContext("2d"); R(x, 2, 12, 36, 14, "#efe6d0"); for (var j = 0; j < 12; j++) R(x, 2 + j, 12 - j, 36 - 2 * j, 1, j > 9 ? "#c04030" : "#e4dbc4"); R(x, 2, 12, 36, 1, "#c04030"); R(x, 16, 16, 8, 10, "#c04030"); R(x, 17, 17, 6, 9, "#7a2018"); break;
      case "tent": c = cvs(30, 20); x = c.getContext("2d"); for (var k = 0; k < 14; k++) R(x, 15 - k, 6 + k, 2 * k + 1, 1, k % 4 === 0 ? "#b88a50" : "#d8b070"); R(x, 13, 12, 5, 8, "#5a3a20"); break;
      case "campfire": c = cvs(12, 12); x = c.getContext("2d"); R(x, 1, 10, 10, 2, "#5a3a20"); R(x, 3, 5, 6, 5, "#f08020"); R(x, 4, 2, 4, 4, "#ffc040"); R(x, 5, 0, 2, 3, "#fff0a0"); break;
      case "banner": c = cvs(10, 30); x = c.getContext("2d"); R(x, 0, 0, 1, 30, "#5a3a20"); R(x, 1, 1, 9, 12, o.color || "#c03030"); R(x, 1, 13, 4, 3, o.color || "#c03030"); R(x, 6, 13, 4, 3, o.color || "#c03030"); P(x, 5, 6, "#e8c050"); break;
      case "palm": c = cvs(24, 34); x = c.getContext("2d"); for (var t = 0; t < 22; t++) R(x, 11 + Math.round(Math.sin(t / 6) * 2), 12 + t, 3, 1, t % 3 ? "#8a6030" : "#6a4420"); [[-1, 0], [1, 0], [-1, -1], [1, -1], [0, -1]].forEach(function (d) { for (var q = 0; q < 10; q++) R(x, 12 + d[0] * q, 10 + d[1] * q + Math.round(q * q / 14), 2, 2, q % 3 ? "#3a9a40" : "#2a7a30"); }); break;
      case "tree": c = cvs(22, 30); x = c.getContext("2d"); R(x, 9, 18, 4, 12, "#6a4420"); R(x, 2, 4, 18, 14, "#3a8a3c"); R(x, 5, 0, 12, 6, "#4aa04a"); R(x, 2, 14, 18, 4, "#2a6a2c"); break;
      case "bush": c = cvs(16, 8); x = c.getContext("2d"); R(x, 1, 2, 14, 6, "#3a8a3c"); R(x, 3, 0, 10, 3, "#4aa04a"); break;
      case "rock": c = cvs(14, 8); x = c.getContext("2d"); R(x, 1, 2, 12, 6, "#8a8a90"); R(x, 3, 0, 8, 3, "#a8a8b0"); R(x, 1, 6, 12, 2, "#6a6a70"); break;
      case "throne": c = cvs(22, 30); x = c.getContext("2d"); R(x, 2, 0, 18, 22, "#b8902a"); R(x, 4, 2, 14, 18, "#a02030"); R(x, 0, 18, 22, 6, "#c8a030"); R(x, 2, 24, 4, 6, "#8a6a20"); R(x, 16, 24, 4, 6, "#8a6a20"); P(x, 10, 0, "#ffe080"); P(x, 11, 0, "#ffe080"); break;
      case "bed": c = cvs(48, 20); x = c.getContext("2d"); R(x, 0, 6, 4, 14, "#7a4a24"); R(x, 44, 10, 4, 10, "#7a4a24"); R(x, 2, 10, 44, 6, "#efe6d8"); R(x, 4, 7, 10, 4, "#ffffff"); R(x, 14, 9, 32, 7, o.color || "#4a6fc0"); R(x, 14, 9, 32, 1, shade(o.color || "#4a6fc0", 0.25)); R(x, 2, 16, 44, 2, "#5a3a20"); break;
      case "desk": c = cvs(40, 20); x = c.getContext("2d"); R(x, 0, 4, 40, 3, "#8a5a30"); R(x, 2, 7, 3, 13, "#6a4420"); R(x, 35, 7, 3, 13, "#6a4420"); R(x, 26, 7, 10, 7, "#7a4a28"); P(x, 31, 10, "#e8c050"); break;
      case "laptop": c = cvs(14, 10); x = c.getContext("2d"); R(x, 2, 0, 10, 7, "#2a2e38"); R(x, 3, 1, 8, 5, o.on === false ? "#1a1e28" : "#7ab8ff"); R(x, 0, 7, 14, 3, "#9aa0aa"); break;
      case "phone": c = cvs(6, 10); x = c.getContext("2d"); R(x, 0, 0, 6, 10, "#202228"); R(x, 1, 1, 4, 7, o.on === false ? "#30343c" : "#8ad0ff"); if (o.badge) { R(x, 3, 0, 3, 3, "#e83040"); } break;
      case "lamp": c = cvs(10, 18); x = c.getContext("2d"); R(x, 1, 0, 8, 5, o.on === false ? "#c8b890" : "#ffe08a"); R(x, 4, 5, 2, 11, "#5a5a60"); R(x, 2, 16, 6, 2, "#5a5a60"); break;
      case "clock": c = cvs(12, 12); x = c.getContext("2d"); R(x, 1, 2, 10, 9, "#e8e8e8"); R(x, 2, 3, 8, 7, "#ffffff"); R(x, 0, 0, 3, 3, "#e83040"); R(x, 9, 0, 3, 3, "#e83040"); R(x, 5, 4, 1, 3, "#202020"); R(x, 6, 6, 2, 1, "#202020"); R(x, 2, 11, 2, 1, "#202020"); R(x, 8, 11, 2, 1, "#202020"); break;
      case "dumbbell": c = cvs(16, 6); x = c.getContext("2d"); R(x, 0, 0, 3, 6, "#3a3e48"); R(x, 13, 0, 3, 6, "#3a3e48"); R(x, 3, 2, 10, 2, "#9aa0aa"); break;
      case "nightstand": c = cvs(18, 14); x = c.getContext("2d"); R(x, 0, 0, 18, 3, "#9a6a3a"); R(x, 1, 3, 16, 11, "#7a4a24"); R(x, 3, 6, 12, 1, "#5a3418"); P(x, 9, 9, "#e8c050"); break;
      case "mug": c = cvs(8, 8); x = c.getContext("2d"); R(x, 0, 1, 6, 7, o.color || "#e85040"); R(x, 6, 3, 2, 3, o.color || "#e85040"); R(x, 1, 2, 4, 1, "#5a3020"); break;
      case "window": { var night = o.time === "night"; c = cvs(44, 34); x = c.getContext("2d"); R(x, 0, 0, 44, 34, "#e8e4dc"); R(x, 3, 3, 38, 28, night ? "#16204a" : "#8ed0ff");
        if (night) { [[8, 8], [30, 6], [20, 14], [34, 20], [12, 22]].forEach(function (s) { P(x, s[0], s[1], "#ffffff"); }); R(x, 28, 10, 6, 6, "#f4f0c8"); R(x, 30, 10, 4, 4, "#16204a"); }
        else { R(x, 8, 18, 12, 4, "#ffffff"); R(x, 11, 16, 7, 2, "#ffffff"); R(x, 30, 8, 6, 6, "#ffe060"); }
        R(x, 21, 3, 2, 28, "#e8e4dc"); R(x, 3, 16, 38, 2, "#e8e4dc"); break; }
      case "frame": c = cvs(20, 16); x = c.getContext("2d"); R(x, 0, 0, 20, 16, "#7a4a24"); R(x, 2, 2, 16, 12, "#8ed0a0"); R(x, 2, 9, 16, 5, "#4a9a50"); R(x, 11, 4, 4, 4, "#ffe060"); break;
      default: c = cvs(8, 8); x = c.getContext("2d"); R(x, 0, 0, 8, 8, "#ff00ff");
    }
    return c;
  };

  /* ---------- sets (static backgrounds, 480 × 270) ---------- */
  var SKY = { day: ["#5ab4f0", "#8fd2ff", "#c4ecff"], dusk: ["#5a3a8a", "#e87a5a", "#ffc48a"], night: ["#070b24", "#121b48", "#22306a"], dawn: ["#7aa0e0", "#f0b0a0", "#ffe0b0"] };
  function sky(x, time, seed) {
    var s = SKY[time] || SKY.day, r = rng(seed);
    for (var y = 0; y < 200; y++) { var t = y / 200, c = t < 0.5 ? mix(s[0], s[1], t * 2) : mix(s[1], s[2], (t - 0.5) * 2); R(x, 0, y, W, 1, c); }
    for (var b = 0; b < 200; b += 8) for (var xx = (b / 8) % 2; xx < W; xx += 2) if (r() < 0.06) P(x, xx, b, shade(s[1], 0.08)); /* dither */
    if (time === "night") { for (var i = 0; i < 90; i++) P(x, Math.floor(r() * W), Math.floor(r() * 150), r() < 0.2 ? "#fff6c0" : "#ffffff"); R(x, 404, 26, 14, 14, "#f6f2d0"); R(x, 408, 24, 12, 12, s[0]); }
    if (time === "day") { R(x, 410, 22, 16, 16, "#fff0a0"); R(x, 412, 20, 12, 20, "#fff0a0"); R(x, 408, 24, 20, 12, "#fff0a0"); }
    if (time === "dusk") { R(x, 360, 150, 40, 20, "#ffd080"); R(x, 364, 146, 32, 4, "#ffd080"); }
  }
  function hills(x, base, col, seed, amp, step) {
    var r = rng(seed), h = 0;
    if (amp >= 40) { var p1 = r() * 6, p2 = r() * 6, p3 = r() * 6;
      for (var mx = 0; mx < W; mx += 2) { var mh = amp * (0.55 + 0.25 * Math.sin(mx / 61 + p1) + 0.15 * Math.sin(mx / 23 + p2) + 0.05 * Math.sin(mx / 9 + p3)); R(x, mx, base - mh, 2, mh + 80, col); R(x, mx, base - mh, 2, 2, shade(col, 0.22)); }
      return; }
    for (var xx = 0; xx < W; xx += step) { h = Math.max(4, Math.min(amp, h + (r() - 0.5) * amp * 0.5 + (amp / 2 - h) * 0.08)); R(x, xx, base - h, step, h + 80, col); R(x, xx, base - h, step, 1, shade(col, 0.15)); }
  }
  function ground(x, y0, col, seed) { var r = rng(seed); R(x, 0, y0, W, H - y0, col); R(x, 0, y0, W, 2, shade(col, 0.15)); for (var i = 0; i < 700; i++) P(x, Math.floor(r() * W), y0 + 3 + Math.floor(r() * (H - y0 - 3)), r() < 0.5 ? shade(col, -0.1) : shade(col, 0.08)); }
  function bricks(x, x0, y0, w, h, col) { R(x, x0, y0, w, h, col); for (var yy = y0 + 3; yy < y0 + h; yy += 4) { R(x, x0, yy, w, 1, shade(col, -0.18)); for (var xx = x0 + ((yy / 4) % 2 ? 0 : 4); xx < x0 + w; xx += 8) R(x, xx, yy - 3, 1, 3, shade(col, -0.18)); } }
  function dome(x, cx, top, r, col) { for (var yy = 0; yy < r; yy++) { var half = Math.round(Math.sqrt(r * r - (r - yy) * (r - yy))); R(x, cx - half, top + yy, half * 2, 1, yy < r / 3 ? shade(col, 0.2) : col); } R(x, cx, top - 5, 1, 5, "#e8c050"); }
  function walls(x, o) {
    var col = o.wall || "#d8b880", y0 = o.y || 120, gx = o.gateX || 150;
    bricks(x, 40, y0, 260, 90, col);
    for (var c = 40; c < 300; c += 12) R(x, c, y0 - 6, 7, 6, col); /* crenels */
    [40, 280].forEach(function (tx) { bricks(x, tx - 12, y0 - 26, 36, 116, shade(col, -0.05)); for (var c2 = tx - 12; c2 < tx + 24; c2 += 9) R(x, c2, y0 - 32, 6, 6, shade(col, -0.05)); });
    R(x, gx, y0 + 40, 36, 50, "#3a2416"); dome(x, gx + 18, y0 + 32, 18, "#3a2416"); R(x, gx + 2, y0 + 42, 32, 48, "#5a3a20");
    for (var v = gx + 5; v < gx + 34; v += 6) R(x, v, y0 + 42, 1, 48, "#3a2416");
    if (o.domes !== false) { dome(x, 200, y0 - 30, 22, o.domeColor || "#3a8ad0"); R(x, 178, y0 - 8, 44, 10, shade(col, 0.1)); dome(x, 250, y0 - 16, 12, o.domeColor || "#3a8ad0"); }
  }
  function throneRoom(x, o) {
    var wall = o.wall || "#e8c880"; R(x, 0, 0, W, 200, wall);
    for (var a = 0; a < 5; a++) { var ax = 30 + a * 92; R(x, ax, 30, 60, 170, shade(wall, -0.25)); dome(x, ax + 30, 10, 30, shade(wall, -0.25)); R(x, ax + 6, 40, 48, 160, o.arch || "#f2d898"); dome(x, ax + 30, 22, 24, o.arch || "#f2d898"); }
    for (var cx = 20; cx < W; cx += 92) R(x, cx, 0, 10, 200, shade(wall, 0.12));
    R(x, 0, 200, W, 70, "#9a2a30"); R(x, 0, 200, W, 2, "#c84850"); R(x, 160, 200, 160, 70, "#c83a40"); for (var yy = 206; yy < 270; yy += 10) R(x, 160, yy, 160, 1, "#e8b830");
    R(x, 190, 176, 100, 24, "#c8a030"); R(x, 190, 176, 100, 2, "#ffe080");
  }
  function room(x, o) {
    var wall = o.wall || "#c8b8e0", floor = o.floor || "#8a6a4a"; R(x, 0, 0, W, 200, wall); for (var sx = 0; sx < W; sx += 24) R(x, sx, 0, 1, 200, shade(wall, -0.05));
    R(x, 0, 196, W, 4, shade(wall, -0.3)); R(x, 0, 200, W, 70, floor); for (var fy = 206; fy < 270; fy += 8) R(x, 0, fy, W, 1, shade(floor, -0.15));
  }
  PK.SETS = {
    /* city walls with domes and a gate (Otrar-like trading city) */
    city: function (x, o) { sky(x, o.time || "day", o.seed); hills(x, 160, o.hillColor || "#9ab87a", o.seed + 1, 30, 6); walls(x, o); ground(x, 210, o.ground || "#e0c890", o.seed + 2); R(x, 0, 228, W, 10, shade(o.ground || "#e0c890", -0.08)); },
    desert: function (x, o) { sky(x, o.time || "day", o.seed); hills(x, 170, "#d8b070", o.seed + 1, 40, 8); hills(x, 196, "#e6c486", o.seed + 2, 26, 10); ground(x, 210, "#ecd09a", o.seed + 3); },
    steppe: function (x, o) { sky(x, o.time || "day", o.seed); hills(x, 150, "#7a90b8", o.seed + 1, 60, 8); hills(x, 190, "#7ab060", o.seed + 2, 24, 10); ground(x, 210, "#8ac06a", o.seed + 3); },
    plain: function (x, o) { sky(x, o.time || "day", o.seed); hills(x, 196, "#8ab870", o.seed + 1, 18, 12); ground(x, 210, "#9ac878", o.seed + 2); },
    throne: function (x, o) { throneRoom(x, o); },
    bedroom: function (x, o) { room(x, { wall: o.time === "night" ? "#3a3a6a" : (o.wall || "#c8d4f0"), floor: o.time === "night" ? "#4a3a3a" : "#9a7a5a" }); },
    office: function (x, o) { room(x, { wall: o.wall || "#d8e0e8", floor: "#7a7a88" }); }
  };
  /* default furniture of each set, so a scene only has to name the set */
  /* [name, x, bottom y, opts] — every prop is drawn at 2× (opts.scale to change), x = its left, y = where it stands */
  var SET_PROPS = {
    city: [["banner", 30, 88, { color: "#c03030" }], ["banner", 290, 88, { color: "#2a7ac0" }], ["palm", 318, 214], ["palm", -6, 214]],
    desert: [["palm", 404, 214], ["rock", 60, 214]],
    steppe: [["yurt", 322, 214], ["yurt", 400, 216], ["campfire", 296, 214], ["bush", 60, 214]],
    plain: [["tree", 400, 214], ["bush", 80, 214], ["rock", 260, 216]],
    throne: [["throne", 218, 176], ["banner", 116, 110, { color: "#2a7ac0" }], ["banner", 344, 110, { color: "#2a7ac0" }]],
    bedroom: [["window", 40, 130], ["frame", 392, 112], ["bed", 40, 214], ["nightstand", 150, 214], ["lamp", 154, 186]],
    office: [["window", 330, 130], ["desk", 210, 214], ["laptop", 228, 182], ["mug", 290, 182]]
  };

  /* ---------- the film: one GSAP timeline over all the scenes ---------- */
  /* story = { scale, scenes: [ { t0, t1, set, time, seed, title, titleAt, tags: [{ text, color, t }], actors: [...], props: [...],
   *                             camera: "pan" | "still", bubble: { text, t }, list: { title, items: [{ text, t }], strike }, fx: "rain|stars" } ],
   *           cast: { id: spec } } — built by build.mjs from story.json + the voiceover's word times. */
  PK.buildFilm = function (root, story, tl) {
    var S = story.scale || 8, cast = story.cast || {};
    function place(el, lx, ly, w, h) { el.style.cssText += ";position:absolute;left:" + lx * S + "px;top:" + ly * S + "px;width:" + w * S + "px;height:" + h * S + "px;image-rendering:pixelated;"; }
    function canvasEl(c, lx, ly) { c.className = "pk"; place(c, lx, ly, c.width, c.height); return c; }
    function spriteOf(id) {
      var spec = cast[id] || { kind: "human" };
      if (spec.kind === "camel" || spec.kind === "horse") return PK.animal(spec.kind, spec);
      return PK.human(spec);
    }
    story.scenes.forEach(function (sc, si) {
      var host = root.querySelector('[data-scene="' + si + '"]'); if (!host) return;
      var dur = sc.t1 - sc.t0, t0 = sc.t0;
      var cam = document.createElement("div"); cam.className = "pk-cam"; cam.style.cssText = "position:absolute;left:0;top:0;width:" + (W + 40) * S + "px;height:" + H * S + "px;";
      host.appendChild(cam);
      var bg = cvs(W + 40, H), bx = bg.getContext("2d"), o = Object.assign({ seed: hashStr(sc.set + si) % 9999 }, sc);
      /* sets are drawn 480 wide; widen by repeating the right edge so the camera can pan 40 px */
      var base = cvs(W, H); (PK.SETS[sc.set] || PK.SETS.plain)(base.getContext("2d"), o);
      bx.drawImage(base, 0, 0); bx.drawImage(base, W - 40, 0, 40, H, W, 0, 40, H);
      (sc.noDefaultProps ? [] : SET_PROPS[sc.set] || []).concat(sc.props || []).forEach(function (p) {
        var name = p[0] || p.name, px = p[1] != null ? p[1] : p.x, py = p[2] != null ? p[2] : p.y, po = p[3] || p.opts || {};
        if (name === "window" || name === "bed" || name === "lamp") po = Object.assign({ time: sc.time }, po);
        var c = PK.prop(name, po), k = po.scale || 2; bx.imageSmoothingEnabled = false; bx.drawImage(c, px, py - c.height * k, c.width * k, c.height * k);
      });
      cam.appendChild(canvasEl(bg, 0, 0));
      if (sc.time === "night" && (sc.set === "bedroom" || sc.set === "office")) { var dim = document.createElement("div"); dim.style.cssText = "position:absolute;inset:0;background:rgba(10,14,40,.28);"; cam.appendChild(dim); }
      /* drifting clouds (outdoor sets) */
      if (["city", "desert", "steppe", "plain"].indexOf(sc.set) >= 0 && sc.time !== "night") {
        var r = rng(o.seed + 7);
        for (var k = 0; k < 3; k++) {
          var cl = cvs(40, 12), cx2 = cl.getContext("2d"); R(cx2, 4, 4, 32, 8, "#ffffff"); R(cx2, 10, 0, 16, 6, "#ffffff"); R(cx2, 0, 8, 40, 4, "#f0f6ff");
          var ce = canvasEl(cl, Math.floor(r() * 400), 14 + k * 18); cam.appendChild(ce);
          tl.fromTo(ce, { x: 0 }, { x: (12 + k * 6) * S, duration: dur, ease: "none" }, t0);
        }
      }
      /* actors */
      (sc.actors || []).forEach(function (a, ai) {
        var n = a.count || 1;
        for (var m = 0; m < n; m++) {
          var spec0 = cast[a.who] || {}, sp = spriteOf(a.who), K = a.scale || (sp.w > 20 && !spec0.rider ? 3 : (story.actorScale || 2)), fw = sp.w, fh = sp.h;
          var box = document.createElement("div"); box.className = "pk-actor";
          var sx = (a.x || 0) - m * (a.spacing || 24), sy = (a.y || 214) - fh * K;
          place(box, sx, sy, fw * K, fh * K); box.style.overflow = "hidden"; if (a.flip) box.style.transform = "scaleX(-1)";
          var sheet = cvs(fw, fh * sp.frames.length), shx = sheet.getContext("2d"); sp.frames.forEach(function (fr, i) { shx.drawImage(fr, 0, i * fh); });
          sheet.style.cssText = "position:absolute;left:0;top:0;width:" + fw * K * S + "px;height:" + fh * K * sp.frames.length * S + "px;image-rendering:pixelated;";
          fh = fh * K;
          box.appendChild(sheet); cam.appendChild(box);
          var wrap = document.createElement("div"); /* movement on a wrapper so the flip stays on the box */
          var moveEl = box;
          var walkFrom = a.from != null ? a.from : null, walkTo = a.to != null ? a.to : null;
          var tw0 = t0 + (a.start || 0), tw1 = a.end != null ? t0 + a.end : sc.t1;
          if (walkTo != null) {
            var dx = (walkTo - (a.x || 0)) * S;
            tl.fromTo(moveEl, { x: 0 }, { x: dx, duration: Math.max(0.1, tw1 - tw0), ease: "none" }, tw0);
          }
          /* frames: walking cycles through the walk frames; « up » holds the arms-up frame; idle bobs */
          var frameList = a.pose === "up" ? [4] : walkTo != null ? (sp.frames.length >= 4 ? [0, 1, 2, 3] : [0, 1]) : [0];
          var fps = a.fps || 6, step = 1 / fps;
          tl.set(sheet, { y: -frameList[0] * fh * S }, t0);
          if (frameList.length > 1) for (var tt = tw0, q = 0; tt < tw1; tt += step, q++) tl.set(sheet, { y: -frameList[q % frameList.length] * fh * S }, tt);
          /* idle: a standing actor breathes — 1 pixel down / up every half second, out of step with its neighbours */
          if (walkTo == null && a.bob !== false) for (var bt = t0 + 0.25 + ((m * 0.17 + ai * 0.11) % 0.5), bq = 0; bt < sc.t1; bt += 0.5, bq++) tl.set(box, { y: (bq % 2 ? 0 : 1) * S }, bt);
          if (a.pop) tl.fromTo(box, { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: "back.out(2)" }, t0 + (a.popAt || 0));
          if (a.fade) tl.to(box, { opacity: 0, duration: 0.3 }, t0 + a.fade);
        }
      });
      /* checklist board (motivation) */
      if (sc.list) {
        var L = sc.list, lw = 150, lh = 26 + L.items.length * 14, lc = cvs(lw, lh), lx = lc.getContext("2d");
        R(lx, 0, 0, lw, lh, "#2a2030"); R(lx, 2, 2, lw - 4, lh - 4, "#fff6e0"); R(lx, 2, 2, lw - 4, 14, "#e86a3a");
        PK.text(lx, L.title || "THE PLAN", 8, 6, "#ffffff");
        L.items.forEach(function (it, ii) { R(lx, 8, 22 + ii * 14, 8, 8, "#2a2030"); R(lx, 9, 23 + ii * 14, 6, 6, "#ffffff"); PK.text(lx, it.text, 22, 23 + ii * 14, "#2a2030"); });
        var le = canvasEl(lc, L.x || 300, L.y || 40); cam.appendChild(le);
        tl.fromTo(le, { y: 40 * S, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: "back.out(1.6)" }, t0 + (L.t != null ? L.t - t0 : 0.1));
        L.items.forEach(function (it, ii) {
          var tick = cvs(8, 8), tx = tick.getContext("2d"); R(tx, 1, 4, 2, 2, "#2aa050"); R(tx, 3, 5, 1, 2, "#2aa050"); R(tx, 4, 3, 1, 2, "#2aa050"); R(tx, 5, 1, 2, 2, "#2aa050");
          var te = canvasEl(tick, (L.x || 300) + 8, (L.y || 40) + 22 + ii * 14); cam.appendChild(te);
          if (L.strike) { te.style.opacity = 0; }
          else tl.fromTo(te, { opacity: 0, scale: 2 }, { opacity: 1, scale: 1, duration: 0.15 }, it.t != null ? it.t : t0 + 0.4 + ii * 0.3);
        });
        if (L.strike) { var dimL = document.createElement("div"); place(dimL, L.x || 300, L.y || 40, lw, lh); dimL.style.background = "rgba(40,40,60,.45)"; cam.appendChild(dimL); tl.fromTo(dimL, { opacity: 0 }, { opacity: 1, duration: 0.4 }, L.strikeAt != null ? L.strikeAt : t0 + 0.6); }
      }
      /* thought / speech bubble */
      if (sc.bubble) {
        var B = sc.bubble, lines = String(B.text).toUpperCase().split("|"), bw = Math.max.apply(null, lines.map(function (l) { return PK.textWidth(l); })) + 16, bh = lines.length * 10 + 10;
        var bc = cvs(bw, bh + 8), bxx = bc.getContext("2d"); R(bxx, 2, 0, bw - 4, bh, "#ffffff"); R(bxx, 0, 2, bw, bh - 4, "#ffffff"); R(bxx, 12, bh, 6, 3, "#ffffff"); R(bxx, 10, bh + 4, 3, 3, "#ffffff");
        lines.forEach(function (l, li) { PK.text(bxx, l, 8, 6 + li * 10, "#2a2030"); });
        var be = canvasEl(bc, B.x || 200, B.y || 60); cam.appendChild(be);
        tl.fromTo(be, { scale: 0, opacity: 0, transformOrigin: "10% 100%" }, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2)" }, B.t != null ? B.t : t0 + 0.3);
      }
      /* camera */
      if (sc.camera !== "still") tl.fromTo(cam, { x: 0 }, { x: -(sc.camera === "pan-left" ? 0 : 24) * S, duration: dur, ease: "none" }, t0);
      /* title banner (top) and tags */
      if (sc.title) {
        var tw = PK.textWidth(sc.title, 2) + 12, tc = cvs(tw, 22), tx2 = tc.getContext("2d");
        PK.text(tx2, sc.title, 6, 4, sc.titleColor || "#ffe25a", { scale: 2, outline: "#1b1420", shadow: "#1b1420" });
        var te2 = canvasEl(tc, Math.round((W - tw) / 2), 8); host.appendChild(te2);
        tl.fromTo(te2, { y: -30 * S, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: "back.out(1.8)" }, sc.titleAt != null ? sc.titleAt : t0 + 0.05);
      }
      (sc.tags || []).forEach(function (g, gi) {
        var gw = PK.textWidth(g.text) + 16, gc = cvs(gw, 13), gx = gc.getContext("2d"), col = g.color || "#2aa050";
        R(gx, 0, 1, gw, 11, "#1b1420"); R(gx, 1, 0, gw - 2, 13, "#1b1420"); R(gx, 1, 1, gw - 2, 11, "#fff8e8"); R(gx, 2, 2, 8, 9, col);
        if (g.icon === "warn") { R(gx, 5, 4, 2, 4, "#ffffff"); R(gx, 5, 9, 2, 1, "#ffffff"); } else { R(gx, 3, 6, 2, 2, "#ffffff"); R(gx, 5, 7, 1, 2, "#ffffff"); R(gx, 6, 5, 1, 2, "#ffffff"); R(gx, 7, 3, 2, 2, "#ffffff"); }
        PK.text(gx, g.text, 12, 3, "#1b1420");
        var ge = canvasEl(gc, g.x != null ? g.x : 300, g.y != null ? g.y : 40 + gi * 16); host.appendChild(ge);
        tl.fromTo(ge, { scale: 0.3, opacity: 0, transformOrigin: "0% 50%" }, { scale: 1, opacity: 1, duration: 0.22, ease: "back.out(2.2)" }, g.t != null ? g.t : t0 + 0.4 + gi * 0.35);
      });
      /* a 2-frame pixel wipe in from the previous scene */
      if (si > 0 && sc.wipe !== false) {
        var wipe = document.createElement("div"); wipe.style.cssText = "position:absolute;inset:0;pointer-events:none;";
        for (var b = 0; b < 9; b++) { var bar = document.createElement("div"); bar.style.cssText = "position:absolute;left:0;width:100%;top:" + (b * 30) * S + "px;height:" + 30 * S + "px;background:#1b1420;transform-origin:0 50%;"; wipe.appendChild(bar); tl.fromTo(bar, { scaleX: 1 }, { scaleX: 0, duration: 0.22, ease: "steps(6)" }, t0 + b * 0.012); }
        host.appendChild(wipe);
      }
    });
  };
})();
