import { useLayoutEffect } from 'react'
import { StoreProvider, useStore } from './lib/store'
import { applyTheme } from './lib/theme'
import { useRoute } from './lib/router'
import Library from './views/Library'
import RepertoireView, { NotFound } from './views/RepertoireView'
import StudyView from './views/StudyView'
import LineEditor from './views/LineEditor'
import DrillView from './views/DrillView'
import SettingsView from './views/SettingsView'

function Screen() {
  const route = useRoute()
  const [a, b, c, d] = route.parts
  if (!a) return <Library />
  if (a === 'rep' && b && c === 'line' && d) return <StudyView key={d} repId={b} lineId={d} />
  if (a === 'rep' && b) return <RepertoireView repId={b} />
  if (a === 'edit' && b && c) {
    const ply = route.query.get('ply')
    return <LineEditor key={route.parts.join('/') + route.query} repId={b} lineId={c} fromLineId={route.query.get('from')} fromPly={ply === null ? null : Number(ply)} />
  }
  if (a === 'drill') return <DrillView route={route} />
  if (a === 'settings') return <SettingsView />
  return <NotFound />
}

function Nav() {
  const route = useRoute()
  const tab = route.parts[0] === 'drill' ? 'drill' : route.parts[0] === 'settings' ? 'settings' : 'library'
  const items = [
    { id: 'library', href: '#/', label: 'Library', icon: '♜' },
    { id: 'drill', href: '#/drill', label: 'Drill', icon: '⟳' },
    { id: 'settings', href: '#/settings', label: 'Settings', icon: '⚙' },
  ]
  return (
    <nav className="nav">
      <a className="brand" href="#/">
        <span className="brand-mark">♞</span> Gambit Trainer
      </a>
      <div className="tabs">
        {items.map((i) => (
          <a key={i.id} href={i.href} className={`tab${tab === i.id ? ' on' : ''}`}>
            <span className="tab-icon">{i.icon}</span>
            <span>{i.label}</span>
          </a>
        ))}
      </div>
    </nav>
  )
}

function ThemeSync() {
  const theme = useStore().data.settings.theme
  useLayoutEffect(() => applyTheme(theme), [theme])
  return null
}

export default function App() {
  return (
    <StoreProvider>
      <ThemeSync />
      <Nav />
      <main>
        <Screen />
      </main>
    </StoreProvider>
  )
}
