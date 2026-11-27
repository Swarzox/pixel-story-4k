---
name: pixel-story-4k
description: Turn a story script and its voiceover into a 4K pixel-art animated video (retro pixel characters, sets, title banners and tags, cut on the narration's words), rendered with HyperFrames. Use when the person asks for a "4K pixel art animation", a "pixel story video", or gives a script + voiceover and wants this style. Makes a character sheet first and waits for approval before animating.
---

# Pixel Story 4K

You turn a **script** and its **voiceover** (mp3 / wav) into a pixel-art video: chunky retro characters drawn in code, detailed sets,
a big pixel title banner per scene and small tags that pop on the words. Everything is drawn by `engine/pixelkit.js`; you never draw
pixels yourself — you write ONE file, `story.json`, and run the engine. Output: 3840 × 2160 MP4 (or 1920 × 1080).

Needs: Node 18+, ffmpeg. HyperFrames runs through `npx hyperframes` (it installs itself; the first transcription downloads a
speech model, the first render downloads a headless browser).

`ENGINE` below = the `engine` folder next to this file.

## The workflow (always in this order)

1. **Set up.** Make a project folder, copy the voiceover in as `voice.mp3` (convert with ffmpeg if needed) and keep the script.
2. **Words.** Run `npx hyperframes transcribe voice.mp3 --json` in the folder. It writes `transcript.json` (every word with its
   start / end). Read it: scenes are anchored on these words **exactly as heard** — numbers come as digits (« 1218 », « 450 »),
   names may be spelled the way the model heard them (« Inalchuk », « Sirdarya »).
3. **Character sheet (the consistency step).** Read the whole script. List every character, animal and important place, and write
   `story.json` with `title`, `size`, `voice` and the full `cast` (see « Cast » below). Then:
   `node ENGINE/build.mjs story.json --sheet` and `npx hyperframes snapshot sheet --at 1 --no-end --describe false -o sheet/png`.
   Show the person `sheet/png/frame-00-at-1s.png` (and say what each design is). **Stop and ask them to approve or change it.**
   Change what they ask, re-run the sheet, ask again. Do not animate before they approve.
4. **Scenes.** One scene per beat of the narration (one sentence, or one idea — usually 3 to 8 seconds). For each: the set, the time
   of day, a TITLE (the beat in ≤ 26 characters, all caps), up to 3 tags on the key words (a date, a name, a number, an object), the
   actors and what they do, and the props that tell the story. Then `node ENGINE/build.mjs story.json` → `film/index.html`.
   Fix every « anchor not found » line it prints (use the word as written in transcript.json).
5. **Check.** `npx hyperframes snapshot film --at <one time per scene> --no-end --describe false -o film/check` and look at the
   contact sheet: every title readable, actors on the ground and not overlapping, tags not covering a face. Fix and rebuild.
6. **Render.** `npx hyperframes render film -o film.mp4` (`--quality high`). Tell the person where the file is.

## story.json

```json
{
  "title": "Otrar, 1218",
  "size": "4k",                // "4k" (3840×2160, default) or "1080p"
  "fps": 30,
  "voice": "voice.mp3",
  "music": "music.mp3",        // optional bed, "musicVolume": 0.12
  "actorScale": 2,             // people drawn ×2 (default); 3 for a story with one or two characters in a room
  "cast": { "<id>": { ... } },
  "scenes": [ { ... } ]
}
```

### Cast
- **Person** `{ "kind": "human", "skin", "hair", "hairStyle": "short|long|bald|bun|ponytail", "beard": "none|short|long|mustache",
  "hat": "none|turban|fur|crown|helmet|cap|hood|headscarf", "hatColor", "outfit", "accent" (belt / sash), "pants", "shoes",
  "robe": true (long robe), "cape": "<colour>", "glasses": true, "pajamas": true }` — colours are hex.
- **Animal** `{ "kind": "camel" | "horse", "color", "load": "silk|silver|furs|none", "rider": { a person spec } }`.
- One id per look. The SAME id is reused in every scene: that is what keeps a character identical through the video. A character who
  changes clothes gets a second id (`you`, `you_day`). Optional `"name"` = the label on the character sheet (`"YOU - DAY"`); the
  pixel font has A–Z, 0–9 and `. , ! ? ' : - & / # + %`.

### Scene
```json
{ "start": "But Otrar's",            // the first word(s) of the beat in transcript.json (scene 1 starts at 0)
  "set": "city|desert|steppe|plain|throne|bedroom|office", "time": "day|dusk|night|dawn",
  "title": "GOVERNOR INALCHUQ", "titleAt": "governor",                 // the banner pops on that word
  "tags": [ { "text": "SPIES!", "at": "spies", "x": 250, "y": 136, "color": "#e83040", "icon": "warn" } ],
  "actors": [ { "who": "inalchuq", "x": 160, "y": 222, "pop": true },
              { "who": "merchant", "x": -10, "to": 130, "y": 222, "count": 3, "spacing": 40 } ],
  "props": [ ["chest", 200, 214], ["clock", 156, 186, { "scale": 2 }] ],
  "list": { "title": "THE PLAN", "x": 300, "y": 40, "items": [ { "text": "GET UP EARLY", "at": "early" } ], "strike": false },
  "bubble": { "text": "LINE ONE|LINE TWO", "x": 250, "y": 60, "at": "different" },
  "camera": "pan|still" }
```
- Coordinates are on a 480 × 270 grid (the engine scales ×8 for 4K). The ground is at y ≈ 210–234: an actor's `y` is where its feet
  stand. People are 36 × 60, camels 84 × 90. Keep people ≥ 40 apart (`spacing`) unless they stand in a crowd.
- `to`: the actor walks from `x` to `to` during the scene (`startAt`: a word to start walking on). `flip`: faces left.
  `pose: "up"`: arms up. `pop` / `popAt`: pops in (on a word).
- Props (drawn ×2, [name, left x, bottom y]): chest, coins, scroll, yurt, tent, campfire, banner, palm, tree, bush, rock, throne,
  bed, nightstand, desk, laptop, phone (`{ "badge": true }`), lamp, clock, dumbbell, mug, window, frame. Each set already has its own
  furniture; add `"noDefaultProps": true` to start empty.
- Text (titles, tags, lists, bubbles): the pixel font has A–Z, 0–9 and . , ! ? ' : - ~ & $ / # + %. Keep titles short; put the
  detail in the tags. Never write text into a sprite.

## Style rules
- One clear story beat per scene, a title on every scene, tags only on words that matter (dates, names, numbers, objects).
- Violence stays off screen: show the consequence with a title or a tag (« CARAVAN SEIZED »), never blood or a weapon aimed at someone.
- Same cast ids everywhere; same set for the same place; time of day follows the story (dusk, night, morning).
