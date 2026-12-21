// Color palettes. The colors themselves live in src/index.css as CSS variables
// under [data-theme="…"]; this list drives the picker and the browser chrome color.

export interface ThemeInfo {
  id: string
  name: string
  dark: boolean
  /** Preview colors for the picker: background, panel, accent, light square, dark square. */
  swatch: [string, string, string, string, string]
}

export const THEMES: ThemeInfo[] = [
  { id: 'midnight', name: 'Midnight', dark: true, swatch: ['#16181d', '#1f2229', '#e8b04b', '#e9dcc0', '#8a6e4f'] },
  { id: 'forest', name: 'Forest', dark: true, swatch: ['#111814', '#18221c', '#8fcf7a', '#eeeed2', '#769656'] },
  { id: 'ocean', name: 'Ocean', dark: true, swatch: ['#0e1522', '#152033', '#56b6e8', '#dee3e6', '#8ca2ad'] },
  { id: 'rosewood', name: 'Rosewood', dark: true, swatch: ['#1a1316', '#241a1f', '#e8899b', '#f0dcd4', '#a86a72'] },
  { id: 'daylight', name: 'Daylight', dark: false, swatch: ['#f3f0e9', '#ffffff', '#b06d12', '#f0d9b5', '#b58863'] },
  { id: 'paper', name: 'Paper', dark: false, swatch: ['#eef1f4', '#ffffff', '#2f6fd6', '#e8edf2', '#7d94ad'] },
]

export const DEFAULT_THEME = 'midnight'

export function themeInfo(id: string | undefined): ThemeInfo {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}

/** Put the theme on <html> and tint the mobile browser bar to match. */
export function applyTheme(id: string) {
  const t = themeInfo(id)
  const root = document.documentElement
  if (root.dataset.theme !== t.id) root.dataset.theme = t.id
  root.style.colorScheme = t.dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.swatch[0])
}

/** Resolved value of a theme CSS variable, for places that can't use var() (SVG arrows). */
export function themeColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}
