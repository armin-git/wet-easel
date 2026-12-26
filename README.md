# WET EASEL

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

A browser-only painting atelier where you watch AI models paint stroke by stroke across textured linen paper with an animated wooden brush, multi-medium bristle physics, mystery guess mode, and side-by-side model duels.

**Live demo:** https://armin-git.github.io/wet-easel/

![WET EASEL — stroke-by-stroke painting studio](assets/catalog-1280x720.png)

Built for [Pollinations Quest #23937](https://github.com/pollinations/pollinations/issues/23937).

## Features

- **Procedural Multi-Medium Brush Engine** — Switch seamlessly between **Impasto Oil** (multi-fiber bristles with pigment ridges), **Watercolor** (translucent wet blooms), **Charcoal** (dusty paper-tooth grain), and **Brush Ink** (tapered calligraphic strokes) with a live animated paintbrush cursor.
- **3-Stage Layered Painting** — Each prompt renders in 3 live sequential calls: **Underpainting**, **Subject & Form**, and **Highlights & Details**, paired with an artist studio journal.
- **Playback, Scrubber & Exports** — Play/Pause, `0.5×–4×` speed control, interactive stroke timeline scrubber, **Save PNG**, and **Export WebM** timelapse video.
- **3 Modes** — **Studio**, **Guess Mode** (guess the secret subject in as few strokes as possible), and **Model Duel** (watch two Quest-credit models paint the same subject side by side).
- **Zero Fake Paintings** — Every brushstroke is strictly validated from the live API response; failed or incomplete stages surface an explicit **Retry Stage** button.

## Pollinations Pay & Models

- Uses `<polli-connect>` (`@pollinations/ui`, OAuth PKCE, `sessionStorage` only) — requests `text` access with a `$1` default safety cap.
- Default model: `openai/gpt-6-luna` (quest-credit compatible, `$0.075` input / `$0.375` output per 1M tokens).
- Optional alternates: `tencent/hy4-flash` and `deepseek/deepseek-v4.1-flash-1017` (both quest-credit compatible).
- Typical cost for a full 3-stage painting: roughly **`$0.001`** on quest credit.

## Run Locally

No build step required:

```bash
npx serve .
```

Or deploy directly to GitHub Pages from `main`.
