# Gambit Trainer

A personal chess-openings trainer: a study library of repertoires, Chessly-style drill shuffle with spaced repetition, and in-browser Stockfish analysis. It's a static site, so it runs on GitHub Pages.

## Features

- **Study library**: repertoires grouped by White and Black, each holding named lines with notes. Step through lines with the buttons or the arrow keys.
- **Chapters**: lines can have an optional chapter (e.g. Accepted / Declined). A repertoire page groups lines by chapter, each with its own Drill button, and drill setup lets you choose individual chapters.
- **Add lines**: play both sides on the board, or paste moves/PGN (`1. e4 c6 2. d4 d5 …`). "Branch from here" starts a new line from any position in an existing one. The editor warns about duplicate lines and about two lines playing different moves for you in the same position.
- **Drill shuffle**: pick repertoires, then shuffle all lines or do "due & weak first". The trainer plays the opponent's moves and you play yours from memory. A wrong move is flagged, the hint shows the piece and then the arrow, and lines you miss come back sooner (Leitner boxes: 4h → 1d → 3d → 7d → 16d → 35d).
- **Stockfish 19**: toggle it on in study, drill or the editor to see the eval bar, top lines (MultiPV) and best-move arrows. Depth and line count are set in Settings.
- **Data**: saved in browser localStorage. Export and import a JSON backup from Settings (this is also how you move your repertoire between phone and desktop).

## Default library

New browsers start with the library in `src/data/default-library.json`. To update it, enter lines in the app, export a backup from Settings, and copy the `repertoires` you want into that file. Browsers that already have saved data keep their own library; to push new default lines into them, add a one-time step to `MIGRATIONS` in `src/lib/store.tsx` (see `mergeDefaultRep`). **Settings → Restore missing starter repertoires** brings back any default repertoire you've deleted.

## Engine choice

GitHub Pages can't send the `COOP/COEP` headers that multi-threaded WASM engines need, so this uses the **lite single-threaded** build of Stockfish 19 from the [`stockfish`](https://www.npmjs.com/package/stockfish) npm package: ~1.8 MB and no special headers. It's weaker than full Stockfish but still far beyond human strength, which is plenty for checking opening lines. `scripts/copy-engine.mjs` copies it into `public/engine/` before every dev and build run.

## Develop

```bash
npm install
npm run dev
```

## Deploy to GitHub Pages

1. Create a GitHub repo and push this project to the `main` branch.
2. In the repo, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Every push to `main` builds and deploys through `.github/workflows/deploy.yml`. The site appears at `https://<user>.github.io/<repo>/`.

The build uses relative paths and hash routing, so it works with any repo name.

On a phone, use "Add to Home Screen" to get an app-like icon.

## Stack

Vite + React + TypeScript · [chess.js](https://github.com/jhlywa/chess.js) (rules and PGN) · [react-chessboard](https://github.com/Clariity/react-chessboard) (board with drag and tap-to-move) · [stockfish.js](https://github.com/nmrugg/stockfish.js) (engine, GPL-3.0).
