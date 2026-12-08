import { memo, useRef, useState } from 'react'
import { http } from '../http'
import { Msg } from '../ui'

// A simple volleyball drawn in SVG (three curved seams rotated around the centre).
const Ball = memo(function Ball({ size = 64 }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <radialGradient id="ltBall" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fffdf2" />
          <stop offset="1" stopColor="#f2c14e" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill="url(#ltBall)" stroke="#c28f1c" strokeWidth="2" />
      <g fill="none" stroke="#b3801a" strokeWidth="2.5" strokeLinecap="round">
        <path d="M50 50 Q54 20 88 18" />
        <path d="M50 50 Q54 20 88 18" transform="rotate(120 50 50)" />
        <path d="M50 50 Q54 20 88 18" transform="rotate(240 50 50)" />
      </g>
    </svg>
  )
})

// Small balls that drift upward like a warm-up. [left %, size px, duration s, delay s]
const FLOATERS = [
  [6, 34, 18, 0], [18, 22, 24, 6], [30, 46, 21, 3], [44, 26, 27, 10],
  [58, 38, 19, 1], [70, 24, 25, 8], [82, 44, 22, 4], [92, 28, 26, 12],
]

// Demo accounts (from database.sql)
const DEMO = [
  { role: 'Admin', email: 'admin@gmail.com', password: 'admin' },
  { role: 'Manager', email: 'manager1@gmail.com', password: 'manager' },
]

// Keep the animated scene mounted and out of the input state render path.
const LoginBackground = memo(function LoginBackground() {
  return (
    <div className="lt-bg" aria-hidden="true">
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
  )
})

// Card styles (inline, so no CSS file changes are needed)
const demoWrap = { marginTop: 18 }
const demoTitle = {
  margin: '0 0 8px', textAlign: 'center', fontSize: '.68rem', fontWeight: 700,
  letterSpacing: '.1em', textTransform: 'uppercase', color: '#f2c14e',
}
const demoGrid = { display: 'grid', gridTemplateColumns: '1fr', gap: 10 }
const demoCard = {
  padding: '10px 14px', borderRadius: 12, textAlign: 'left',
  background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.2)',
  borderTop: '3px solid #ee6c2b', minWidth: 0,
}
const demoRole = { margin: '0 0 4px', fontSize: '.85rem', fontWeight: 700, color: '#f2c14e' }
const demoLine = { margin: '2px 0', fontSize: '.85rem', color: 'rgba(255,255,255,.9)', wordBreak: 'break-all' }
const demoLabel = { color: 'rgba(255,255,255,.6)' }

export default function Login({ onLogin }) {
  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  const [msg, setMsg] = useState(null)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      onLogin(await http.post('login.php', {
        email: emailRef.current.value,
        password: passwordRef.current.value,
      }))
    } catch (err) {
      setMsg({ text: err.message, bad: true })
      setTick((t) => t + 1)
      setBusy(false)
    }
  }

  return (
    <div className="lt-login">
      <LoginBackground />

      <main className="lt-card">
        <div className="lt-emblem"><Ball size={52} /></div>
        <h1>LigaTanaw</h1>
        <p className="lt-tag">Every team. Every round. Fair play.</p>
        <form onSubmit={submit}>
          <div className="lt-field">
            <input ref={emailRef} id="lt-email" type="email" placeholder=" " required autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <label htmlFor="lt-email">Email</label>
            <svg className="lt-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
          </div>
          <div className="lt-field">
            <input ref={passwordRef} id="lt-pass" type={show ? 'text' : 'password'} placeholder=" " required autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <label htmlFor="lt-pass">Password</label>
            <svg className="lt-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            <button type="button" className="lt-eye" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
          </div>
          <button type="submit" className="lt-serve" disabled={busy}>
            <span>{busy ? 'Serving…' : 'Serve in'}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </form>
        <div key={tick} className="lt-shake"><Msg msg={msg} /></div>

        {/* Demo accounts (cards, plain text) */}
        <div style={demoWrap}>
          <p style={demoTitle}>Demo accounts</p>
          <div style={demoGrid}>
            {DEMO.map((d) => (
              <div key={d.role} style={demoCard}>
                <p style={demoRole}>{d.role}</p>
                <p style={demoLine}><span style={demoLabel}>Email:</span> {d.email}</p>
                <p style={demoLine}><span style={demoLabel}>Password:</span> {d.password}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="lt-foot">Bagong Tanaw Volleyball League</p>
      </main>
    </div>
  )
}
