import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { CalendarClock, ClipboardCheck, ClipboardList, Flag, Hourglass, MapPin, Trophy, Users } from 'lucide-react'
import { http } from '../http'
import { Msg } from '../ui'

const num = (v) => Number(v) || 0

function fmtDate(d) {
  const x = new Date(`${d}T00:00:00`)
  return Number.isNaN(x.getTime()) ? d : x.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function Dashboard({ user }) {
  const [data, setData] = useState(null)
  const [msg, setMsg] = useState(null)
  const isAdmin = user.role === 'admin'

  useEffect(() => {
    let alive = true
    Promise.all([
      http.get('standings.php'),
      http.get('fixtures.php?status=scheduled&per_page=50'),
      http.get('results.php?status=confirmed&per_page=5'),
      http.get('results.php?status=pending&per_page=1'),
    ])
      .then(([st, fx, done, pend]) => {
        if (!alive) return
        const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in local time
        const sorted = [...(fx.data || [])].sort(
          (a, b) => a.match_date.localeCompare(b.match_date) || a.round - b.round
        )
        const future = sorted.filter((f) => f.match_date >= today)
        setData({
          teams: st.data || [],
          upcoming: (future.length ? future : sorted).slice(0, 4),
          scheduled: num(fx.total),
          latest: done.data || [],
          played: num(done.total),
          pending: num(pend.total),
        })
      })
      .catch((e) => { if (alive) setMsg({ text: e.message, bad: true }) })
    return () => { alive = false }
  }, [])

  const stats = data && [
    { to: '/teams', label: 'Teams', value: data.teams.length, Icon: Users },
    { to: '/results', label: 'Matches played', value: data.played, Icon: ClipboardCheck },
    { to: '/fixtures', label: 'Matches to play', value: data.scheduled, Icon: CalendarClock },
    {
      to: '/results',
      label: isAdmin ? 'Results to confirm' : 'Your pending results',
      value: data.pending,
      Icon: Hourglass,
      attention: data.pending > 0,
    },
  ]

  return (
    <section className="page dash" data-page="dashboard">
      <header className="page-head dash-head">
        <h2>{greeting()}, {user.name.split(' ')[0]}</h2>
        <p className="muted">Here is where the league stands today.</p>
      </header>

      <Msg msg={msg} />

      <div className="stats">
        {!stats && !msg && [0, 1, 2, 3].map((i) => <div key={i} className="stat skeleton" />)}
        {stats && stats.map(({ to, label, value, Icon, attention }) => (
          <Link key={label} to={to} className={`stat${attention ? ' attention' : ''}`}>
            <span className="stat-ic"><Icon size={20} aria-hidden="true" /></span>
            <b>{value}</b>
            <span className="stat-label">{label}</span>
          </Link>
        ))}
      </div>

      {data && (
        <>
          <div className="dash-grid">
            <div className="card">
              <div className="card-head">
                <h3><Trophy size={17} aria-hidden="true" /> League leaders</h3>
                <Link to="/standings">Full standings</Link>
              </div>
              {data.teams.length === 0 && (
                <p className="muted">No teams yet. {isAdmin ? 'Add the first team on the Teams page.' : 'The league admin will add teams soon.'}</p>
              )}
              <ol className="mini-list">
                {data.teams.slice(0, 3).map((t, i) => (
                  <li key={t.id}>
                    <span className={`dash-rank r${i + 1}`}>{i + 1}</span>
                    <span className="badge-team">{t.short_name}</span>
                    <div className="grow">
                      <strong>{t.name}</strong>
                      <div className="chips">
                        <span className="chip win">{num(t.wins)} W</span>
                        <span className="chip loss">{num(t.losses)} L</span>
                      </div>
                    </div>
                    <b className="mini-pts">{num(t.points)} <small>pts</small></b>
                  </li>
                ))}
              </ol>
            </div>

            <div className="card">
              <div className="card-head">
                <h3><CalendarClock size={17} aria-hidden="true" /> Next matches</h3>
                <Link to="/fixtures">Full schedule</Link>
              </div>
              {data.upcoming.length === 0 && (
                <p className="muted">No matches scheduled. {isAdmin ? 'Create fixtures on the Schedule page.' : 'Check back after the admin posts the schedule.'}</p>
              )}
              <ul className="mini-list">
                {data.upcoming.map((f) => (
                  <li key={f.id} className="mini-match">
                    <span className="team">{f.home_name}</span>
                    <span className="mini-vs">vs</span>
                    <span className="team right">{f.away_name}</span>
                    <small className="muted meta meta-left">
                      <span className="meta-item"><Flag size={12} aria-hidden="true" /> Round {f.round}</span>
                      <span className="meta-item"><CalendarClock size={12} aria-hidden="true" /> {fmtDate(f.match_date)}</span>
                      <span className="meta-item"><MapPin size={12} aria-hidden="true" /> {f.venue}</span>
                    </small>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="card dash-wide">
            <div className="card-head">
              <h3><ClipboardList size={17} aria-hidden="true" /> Latest results</h3>
              <Link to="/results">All results</Link>
            </div>
            {data.latest.length === 0 && <p className="muted">No confirmed results yet.</p>}
            <ul className="mini-list">
              {data.latest.map((r) => {
                const homeWon = num(r.home_score) > num(r.away_score)
                return (
                  <li key={r.id} className="mini-match">
                    <span className={`team ${homeWon ? 'win' : 'lose'}`}>{r.home_name}</span>
                    <b className="mini-score">{r.home_score} – {r.away_score}</b>
                    <span className={`team right ${homeWon ? 'lose' : 'win'}`}>{r.away_name}</span>
                    <small className="muted meta meta-left">
                      <span className="meta-item"><Flag size={12} aria-hidden="true" /> Round {r.round}</span>
                      <span className="meta-item"><CalendarClock size={12} aria-hidden="true" /> {fmtDate(r.match_date)}</span>
                    </small>
                  </li>
                )
              })}
            </ul>
          </div>
        </>
      )}
    </section> 
  )
}