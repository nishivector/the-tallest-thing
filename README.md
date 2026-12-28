# The Tallest Thing

You are the storm. Lightning strikes the tallest thing within reach, whoever it belongs to. Hold to gather, slide to move, let go when theirs is taller than yours.

**Play:** https://nishivector.github.io/the-tallest-thing/ (touch, mouse, or arrows and Space; M mutes)

Round 23. Built with three.js and hand-written WebAudio, no assets. The design is in [BRIEF.md](BRIEF.md).

- `sim.js` is the whole game at a fixed 120 steps a second; `main.js`, `art.js`, `sky.js` and `audio.js` show it.
- `node play.cjs phone win` plays it from the title with real pointer events, using the player in `bot.mjs`. `node mindless.mjs 20` shows that striking without looking loses.
