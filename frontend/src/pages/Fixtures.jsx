import { useEffect, useRef, useState } from 'react'
import { CalendarDays, MapPin, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { http } from '../http'
import { usePaged, Pager, Msg, StatusPill } from '../ui'

const blank = { id: null, round: 1, match_date: '', venue: '', home_team_id: '', away_team_id: '', status: 'scheduled' }
const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function Generator({ onDone }) {
  const [f, setF] = useState({ start_date: '', days_between_rounds: 7, venues: 'Main Court', replace: false })
  const [msg, setMsg] = useState(null)

  async function run(e) {
    e.preventDefault()
    if (f.replace && !window.confirm('This deletes ALL existing fixtures and their results. Continue?')) return
    try {
      const r = await http.post('generate.php', {
        start_date: f.start_date,
        days_between_rounds: Number(f.days_between_rounds),
        venues: f.venues.split(',').map((v) => v.trim()).filter(Boolean),
        replace: f.replace,
      })
      setMsg({ text: `Created ${r.fixtures} fixtures over ${r.rounds} rounds for ${r.teams} teams.`, bad: false })
      onDone()
    } catch (err) { setMsg({ text: err.message, bad: true }) }
  }

  return (
    <form className="card grid" onSubmit={run}>
      <h3>Generate round-robin schedule</h3>
      <label>First round date<input type="date" min={today()} value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} required /></label>
      <label>Days between rounds<input type="number" min="1" max="60" value={f.days_between_rounds} onChange={(e) => setF({ ...f, days_between_rounds: e.target.value })} /></label>
      <label>Venues (comma separated)<input value={f.venues} onChange={(e) => setF({ ...f, venues: e.target.value })} /></label>
      <label className="check"><input type="checkbox" checked={f.replace} onChange={(e) => setF({ ...f, replace: e.target.checked })} /> Replace existing schedule</label>
      <button type="submit">Generate</button>
      <Msg msg={msg} />
    </form>
  )
}

export default function Fixtures({ user }) {
  const isAdmin = user.role === 'admin'
  const [q, setQ] = useState('')
  const [round, setRound] = useState('')
  const [status, setStatus] = useState('')
  const list = usePaged('fixtures.php', { q, round, status })
  const [teams, setTeams] = useState([])
  const [form, setForm] = useState(null)
  const [showGen, setShowGen] = useState(false)
  const [msg, setMsg] = useState(null)
  const formRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => { http.get('teams.php?all=1').then((r) => setTeams(r.data)).catch(() => {}) }, [])

  useEffect(() => {
    if (form?.id) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [form])

  function showList() { requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }

  async function save(e) {
    e.preventDefault()
    try {
      if (form.id) await http.put(`fixtures.php?id=${form.id}`, form)
      else await http.post('fixtures.php', form)
      setForm(null); setMsg({ text: 'Saved.', bad: false }); list.reload(); showList()
    } catch (err) { setMsg({ text: err.message, bad: true }) }
  }
  async function remove(f) {
    if (!window.confirm('Archive this fixture? It will be hidden and can be restored from History.')) return
    try { await http.del(`fixtures.php?id=${f.id}`); list.reload(); showList() } catch (err) { setMsg({ text: err.message, bad: true }) }
  }

  const rounds = Object.entries(list.data.reduce((acc, f) => { (acc[f.round] = acc[f.round] || []).push(f); return acc }, {}))

  return (
    <section className="page" data-page="fixtures">
      <div className="row">
        <h2>Schedule</h2>
        {isAdmin && (
          <div className="actions">
            <button onClick={() => setShowGen(!showGen)}><Sparkles size={16} /> Generate</button>
            <button onClick={() => setForm({ ...blank })}><Plus size={16} /> Add</button>
          </div>
        )}
      </div>
      {showGen && isAdmin && <Generator onDone={() => list.reload()} />}

      <div className="grid">
        <input placeholder="Search team or venue" value={q} onChange={(e) => setQ(e.target.value)} />
        <input type="number" min="1" placeholder="Round" value={round} onChange={(e) => setRound(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option><option value="scheduled">Scheduled</option>
          <option value="completed">Completed</option><option value="cancelled">Cancelled</option>
        </select>
      </div>
      <Msg msg={msg} />
      {list.error && <Msg msg={{ text: list.error, bad: true }} />}

      {form && (
        <form ref={formRef} className="card grid" onSubmit={save}>
          <label>Round<input type="number" min="1" value={form.round} onChange={(e) => setForm({ ...form, round: e.target.value })} required /></label>
          <label>Date<input type="date" min={today()} value={form.match_date} onChange={(e) => setForm({ ...form, match_date: e.target.value })} required /></label>
          <label>Venue<input value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} required /></label>
          <label>Home
            <select value={form.home_team_id} onChange={(e) => setForm({ ...form, home_team_id: e.target.value })} required>
              <option value="">Choose…</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <label>Away
            <select value={form.away_team_id} onChange={(e) => setForm({ ...form, away_team_id: e.target.value })} required>
              <option value="">Choose…</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <label>Status
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="scheduled">Scheduled</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
            </select>
          </label>
          <button type="submit">Save</button>
          <button type="button" className="link" onClick={() => setForm(null)}>Cancel</button>
        </form>
      )}

      <div ref={listRef}>
      {rounds.map(([rd, items]) => (
        <div className="round" key={rd}>
          <h3 className="round-title">Round {rd}<small>{items[0].match_date}</small></h3>
          {items.map((f) => (
            <div className="match" key={f.id}>
              <div className="match-main">
                <span className="team">{f.home_name}</span>
                <span className="vs">{f.result_status === 'confirmed' ? `${f.home_score} - ${f.away_score}` : 'vs'}</span>
                <span className="team right">{f.away_name}</span>
              </div>
              <div className="match-meta">
                <span className="meta-left">
                  <span className="meta-item"><CalendarDays size={14} aria-hidden="true" /> {f.match_date}</span>
                  <span className="meta-item"><MapPin size={14} aria-hidden="true" /> {f.venue}</span>
                </span>
                <StatusPill status={f.status} />
              </div>
              {isAdmin && (
                <div className="actions">
                  <button className="small" onClick={() => setForm({ ...f })}><Pencil size={14} /> Edit</button>
                  <button className="small danger" onClick={() => remove(f)}><Trash2 size={14} /> Delete</button>
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
      {!list.loading && !list.data.length && <p className="muted">No fixtures found.</p>}
      </div>
      <Pager page={list.page} total={list.total} perPage={list.per_page} onPage={list.setPage} />
    </section>
  ) 
}
