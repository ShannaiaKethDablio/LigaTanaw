import { useEffect, useState } from 'react'
import { Crown } from 'lucide-react'
import { http } from '../http'
import { Msg } from '../ui'

export default function Standings() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    let alive = true
    http.get('standings.php')
      .then((r) => { if (alive) setRows(Array.isArray(r && r.data) ? r.data : []) })
      .catch((e) => { if (alive) setMsg({ text: e.message, bad: true }) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  return (
    <section className="page" data-page="standings">
      <header className="page-head">
        <h2>Standings</h2>
        <p className="muted">Confirmed results only &middot; 3 points per win</p>
      </header>
      <Msg msg={msg} />
      {loading && <p className="muted">Loading standings…</p>}
      {!loading && !msg && rows.length === 0 && <p className="muted">No teams yet.</p>}
      <ol className="board">
        {rows.map((t, i) => {
          const rank = Number(t.rank) || i + 1
          return (
            <li key={t.id} className={rank <= 3 ? `top-${rank}` : ''}>
              <span className="rank">{rank === 1 ? <Crown size={15} aria-label="Leader" /> : rank}</span>
              <span className="badge-team">{t.short_name}</span>
              <div className="team-info">
                <strong>{t.name}</strong>
                <div className="chips">
                  <span className="chip win">{Number(t.wins) || 0} W</span>
                  <span className="chip loss">{Number(t.losses) || 0} L</span>
                  <span className="chip">Sets {Number(t.sets_won) || 0}-{Number(t.sets_lost) || 0}</span>
                </div>
              </div>
              <span className="pts">{Number(t.points) || 0}<small>pts</small></span>
            </li>
          )
        })}
      </ol> 
    </section>
  )
}