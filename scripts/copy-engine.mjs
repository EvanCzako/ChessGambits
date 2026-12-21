// Copies the single-threaded "lite" Stockfish WASM build into public/engine so it is
// served as static files. This flavor needs no cross-origin isolation headers, which
// GitHub Pages cannot send.
import { copyFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'node_modules', 'stockfish', 'bin')
const dest = join(root, 'public', 'engine')
const files = ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']

mkdirSync(dest, { recursive: true })
for (const f of files) {
  if (!existsSync(join(src, f))) {
    console.error(`Missing ${f} in node_modules/stockfish/bin. Did you run npm install?`)
    process.exit(1)
  }
  copyFileSync(join(src, f), join(dest, f))
}
copyFileSync(join(root, 'node_modules', 'stockfish', 'Copying.txt'), join(dest, 'COPYING.txt'))
console.log('Stockfish engine copied to public/engine')
