# Background music

Drop a track here as **`lobby.mp3`** and it plays. Nothing else is needed — no
code change, no rebuild, no import. `src/music.ts` fetches `/music/lobby.mp3` at
runtime, so the file is swapped by replacing it.

```
public/music/lobby.mp3
```

If the file is absent the game runs exactly as it does now, in silence, and the
♫ button says so rather than failing.

## What will play

Any format the browser can decode. `.mp3` is the safe choice; `.ogg` and `.m4a`
also work in current browsers, but the filename above is what the code asks for,
so rename whatever you use to `lobby.mp3`.

It loops seamlessly, fades in over about a second, and fades out rather than
cutting when switched off. Volume defaults to 0.35 and is persisted per browser
alongside the on/off setting under `skirmish-music-v1`.

Browsers refuse to start audio before the page has been interacted with, so the
track begins on the first click or keypress rather than exactly on load. That is
a platform rule, not a bug.

## Please use something you have the rights to

Ripping a track from another game and shipping it is a copyright problem however
small the project is. Anything you wrote, bought, or took from a library that
grants a licence for this use is fine.
