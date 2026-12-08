import { useEffect, useRef, useState } from 'react'
import { Routes, Route, NavLink, Navigate, useNavigate, useLocation } from 'react-router'
import { CalendarDays, ClipboardList, LayoutDashboard, Menu, Settings, Trophy, Users, X } from 'lucide-react'
import { http } from './http'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Standings from './pages/Standings'
import Teams from './pages/Teams'
import Fixtures from './pages/Fixtures'
import Results from './pages/Results'
import History from './pages/History'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow/600.css'
import '@fontsource/barlow/700.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/barlow-condensed/800.css'
import './styles.css'

// The same moving background as the login page (court, net, rally ball, warm-up balls),
// fixed behind every page. Styles live in styles.css (.lt-* classes + .app-bg).
function Ball({ size = 64 }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <radialGradient id="ltAppBall" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fffdf2" />
          <stop offset="1" stopColor="#f2c14e" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill="url(#ltAppBall)" stroke="#c28f1c" strokeWidth="2" />
      <g fill="none" stroke="#b3801a" strokeWidth="2.5" strokeLinecap="round">
        <path d="M50 50 Q54 20 88 18" />
        <path d="M50 50 Q54 20 88 18" transform="rotate(120 50 50)" />
        <path d="M50 50 Q54 20 88 18" transform="rotate(240 50 50)" />
      </g>
    </svg>
  )
}

// [left %, size px, duration s, delay s]
const FLOATERS = [
  [6, 34, 18, 0], [18, 22, 24, 6], [30, 46, 21, 3], [44, 26, 27, 10],
  [58, 38, 19, 1], [70, 24, 25, 8], [82, 44, 22, 4], [92, 28, 26, 12],
]

function MovingBg() {
  return (
    <div className="app-bg" aria-hidden="true">
      <div className="lt-bg">
        <div className="lt-glow lt-g1" />
        <div className="lt-glow lt-g2" />
        <div className="lt-court" />
        <div className="lt-net" />
        {FLOATERS.map(([left, size, dur, delay], i) => (
          <div key={i} className="lt-floater" style={{ left: `${left}%`, animationDuration: `${dur}s`, animationDelay: `-${delay}s` }}>
            <Ball size={size} />
          </div>
        ))}
        <div className="lt-rally-x">
          <div className="lt-rally-y">
            <div className="lt-rally-spin"><Ball size={72} /></div>
          </div>
        </div>
      </div>
    </div>
  )
}


// Small volleyball logo for the header
function BallMark() {
  return (
    <svg viewBox="0 0 100 100" width="44" height="44" aria-hidden="true">
      <defs>
        <radialGradient id="ltMark" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#fffdf2" /><stop offset="1" stopColor="#f2c14e" /></radialGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill="url(#ltMark)" stroke="#c28f1c" strokeWidth="3" />
      <g fill="none" stroke="#b3801a" strokeWidth="4" strokeLinecap="round">
        <path d="M50 50 Q54 20 88 18" />
        <path d="M50 50 Q54 20 88 18" transform="rotate(120 50 50)" />
        <path d="M50 50 Q54 20 88 18" transform="rotate(240 50 50)" />
      </g>
    </svg>
  )
}

const TABS = [
  ['/dashboard', 'Dashboard', LayoutDashboard],
  ['/standings', 'Standings', Trophy],
  ['/fixtures', 'Schedule', CalendarDays],
  ['/results', 'Results', ClipboardList],
  ['/teams', 'Teams', Users],
]

export default function App() {
  const [user, setUser] = useState(undefined) // undefined = still checking, null = logged out
  const [open, setOpen] = useState(false)     // mobile sidebar open/closed
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsRef = useRef(null)
  const [navHidden, setNavHidden] = useState(() => {   // desktop sidebar shown/hidden
    try { return localStorage.getItem('lt-nav-hidden') === '1' } catch { return false }
  })
  const navigate = useNavigate()
  const { pathname } = useLocation()

  useEffect(() => {
    http.get('me.php').then((r) => setUser(r.user)).catch(() => setUser(null))
  }, [])

  // new page: close the mobile sidebar and jump back to the top
  useEffect(() => {
    setOpen(false)
    setSettingsOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  // mobile sidebar: lock page scroll while open, close with Esc 
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  useEffect(() => {
    const closeOutside = (e) => { if (!settingsRef.current?.contains(e.target)) setSettingsOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])

  // leaving mobile size: make sure the mobile overlay is closed
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 801px)')
    const onChange = (e) => { if (e.matches) setOpen(false) }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // the menu icon: slides the overlay on mobile, shows/hides the sidebar on desktop
  function toggleNav() {
    if (window.matchMedia('(max-width: 800px)').matches) {
      setOpen((o) => !o)
    } else {
      setNavHidden((h) => {
        const next = !h
        try { localStorage.setItem('lt-nav-hidden', next ? '1' : '0') } catch { /* storage blocked */ }
        return next
      })
    }
  }

  async function logout() {
    await http.post('logout.php').catch(() => {})
    setUser(null)
    navigate('/dashboard')
  }

  if (user === undefined) return <p className="center">Loading…</p>
  if (!user) return <Login onLogin={setUser} />

  const current = pathname.startsWith('/history') ? 'History' : (TABS.find(([to]) => pathname.startsWith(to))?.[1] || 'LigaTanaw')

  return (
    <>
      <MovingBg />
      <a className="skip-link" href="#main">Skip to content</a>
      <div className={`shell${open ? ' nav-open' : ''}${navHidden ? ' nav-hidden' : ''}`}>
        <aside className="sidebar" aria-label="Main navigation">
          <div className="side-brand">
            <BallMark />
            <strong>LigaTanaw</strong>
            <button className="side-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
          </div>

          <nav className="side-nav">
            {TABS.map(([to, label, Icon]) => (
              <NavLink key={to} to={to} title={label} className={({ isActive }) => `side-item${isActive ? ' active' : ''}`}>
                <Icon className="side-icon" size={20} aria-hidden="true" />
                <span className="side-label">{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="side-bottom">
            <div className="side-profile">
              <div className="side-avatar" aria-hidden="true">{(user.name || '?').charAt(0).toUpperCase()}</div>
              <div className="side-text">
                <span className="side-name">{user.name}</span>
                <span className="muted">{user.role === 'admin' ? 'League admin' : 'Team manager'}</span>
              </div>
              <div className="settings-wrap" ref={settingsRef}><button className="settings-btn settings-icon-btn" aria-label="Settings" aria-expanded={settingsOpen} onClick={()=>setSettingsOpen(v=>!v)}><Settings size={18}/></button>
                {settingsOpen&&<div className="settings-menu"><button onClick={()=>navigate('/history')}>History</button><button onClick={logout}>Logout</button></div>}
              </div>
            </div>
          </div>
        </aside>

        <div className="side-backdrop" onClick={() => setOpen(false)} />

        <div className="content">
          <div className="topbar">
            <button className="menu-btn" onClick={toggleNav} aria-label="Toggle menu"><Menu size={20} /></button>
            <strong>{current}</strong>
          </div>
          <main id="main">
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard user={user} />} />
              <Route path="/standings" element={<Standings />} />
              <Route path="/fixtures" element={<Fixtures user={user} />} />
              <Route path="/results" element={<Results user={user} />} />
              <Route path="/teams" element={<Teams user={user} />} />
              <Route path="/history" element={<History user={user} />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </>
  )
}
