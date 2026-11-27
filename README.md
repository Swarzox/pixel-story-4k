# Pixel Story 4K — a free Claude plugin

Turn a story script + its voiceover into a **4K pixel-art animation**: retro characters, detailed sets, a title banner per scene and
tags that pop on the narration's words. Claude designs a **character sheet** first (so every character stays the same through the
video), waits for your OK, then builds and renders the animation with HyperFrames (`npx hyperframes`).

▶ Full tutorial: https://www.youtube.com/@makewithremi

## Install

**Option 1: the zip (as in the video).** Download [`pixel-story-4k.zip`](https://github.com/Swarzox/pixel-story-4k/releases/latest/download/pixel-story-4k.zip),
drop it into Claude Code and say: « install this plugin as a skill ».
(Or unzip it and copy its `skills/pixel-story-4k` folder into `~/.claude/skills/`.)

**Option 2: from Claude Code**, type:

```
/plugin marketplace add Swarzox/pixel-story-4k
/plugin install pixel-story-4k@make-with-remi
```

Needs Node 18+ and ffmpeg.

## Use

Give Claude your script and your voiceover and say: « make a 4K pixel art animation of this ». It will:
1. transcribe the voiceover, 2. show you the character sheet, 3. after your OK, build the scenes on the words, 4. render `film.mp4`.

`skills/pixel-story-4k/prompts/story-script.md` is a free prompt that turns any history topic into a narration-style script.

MIT licence.
