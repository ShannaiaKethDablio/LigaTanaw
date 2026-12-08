import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Check, Flag, Pencil, Plus, Trash2 } from 'lucide-react'
import { http } from '../http'
import { usePaged, Pager, Msg, StatusPill } from '../ui'

export default function Results({ user }) {
  const isAdmin = user.role === 'admin'
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const list = usePaged('results.php', { q, status })
  const [form, setForm] = useState(null)       // { id?, fixture_id, home_score, away_score, status }
  const [fixtures, setFixtures] = useState([]) // fixtures that still have no result
  const [msg, setMsg] = useState(null)
  const formRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    if (form?.id) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [form])

  function showList() { requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }

  const mine = (r) => [Number(r.home_team_id), Number(r.away_team_id)].includes(Number(user.team_id))
  const canEdit = (r) => isAdmin || (r.status === 'pending' && mine(r))

  async function openNew() {
    try {
      const extra = isAdmin ? '' : `&team_id=${user.team_id}`
      const r = await http.get(`fixtures.php?no_result=1&per_page=50${extra}`)
      if (!r.data.length) { setMsg({ text: 'No fixtures are waiting for a result.', bad: true }); return }
      setFixtures(r.data)
      setForm({ id: null, fixture_id: r.data[0].id, home_score: 3, away_score: 0, status: 'confirmed' })
    } catch (err) { setMsg({ text: err.message, bad: true }) }
  }
  async function save(e) {
    e.preventDefault()
    try {
      if (form.id) await http.put(`results.php?id=${form.id}`, form)
      else await http.post('results.php', form)
      setForm(null)
      setMsg({ text: isAdmin ? 'Saved.' : 'Submitted. The league admin will confirm it.', bad: false })
      list.reload()
      showList()
    } catch (err) { setMsg({ text: err.message, bad: true }) }
  }
  async function confirm(r) {
    try { await http.put(`results.php?id=${r.id}`, { status: 'confirmed' }); setMsg({ text: 'Result confirmed. Standings updated.', bad: false }); list.reload(); showList() }
    catch (err) { setMsg({ text: err.message, bad: true }) }
  }
  async function remove(r) {
    if (!window.confirm('Archive this result? It will be hidden and can be restored from History.')) return
    try { await http.del(`results.php?id=${r.id}`); list.reload(); showList() } catch (err) { setMsg({ text: err.message, bad: true }) }
  }

  return (
    <section className="page" data-page="results">
      <div className="row"><h2>Results</h2><button onClick={openNew}><Plus size={16} /> {isAdmin ? 'Add' : 'Submit'} result</button></div>
      <div className="grid">
        <input placeholder="Search team" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option>
        </select>
      </div>
      <Msg msg={msg} />
      {list.error && <Msg msg={{ text: list.error, bad: true }} />}

      {form && (
        <form ref={formRef} className="card grid" onSubmit={save}>
          {form.id ? <p>Editing result #{form.id}</p> : (
            <label>Fixture
              <select value={form.fixture_id} onChange={(e) => setForm({ ...form, fixture_id: e.target.value })}>
                {fixtures.map((f) => <option key={f.id} value={f.id}>Rd {f.round}: {f.home_name} vs {f.away_name}</option>)}
              </select>
            </label>
          )}
          <label>Home sets won<input type="number" min="0" max="3" value={form.home_score} onChange={(e) => setForm({ ...form, home_score: e.target.value })} required /></label>
          <label>Away sets won<input type="number" min="0" max="3" value={form.away_score} onChange={(e) => setForm({ ...form, away_score: e.target.value })} required /></label>
          {isAdmin && (
            <label>Status
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="confirmed">Confirmed</option><option value="pending">Pending</option>
              </select>
            </label>
          )}
          <button type="submit">Save</button>
          <button type="button" className="link" onClick={() => setForm(null)}>Cancel</button>
        </form>
      )}

      <div className="stack" ref={listRef}>
        {list.data.map((r) => (
          <article className="match result" key={r.id}>
            <div className="match-main">
              <span className="team">{r.home_name}</span>
              <span className="score">{r.home_score}<i>:</i>{r.away_score}</span>
              <span className="team right">{r.away_name}</span>
            </div>
            <div className="match-meta">
              <span className="meta-left">
                <span className="meta-item"><Flag size={14} aria-hidden="true" /> Round {r.round}</span>
                <span className="meta-item"><CalendarDays size={14} aria-hidden="true" /> {r.match_date}</span>
              </span>
              <StatusPill status={r.status} />
            </div>
            <div className="actions">
              {isAdmin && r.status === 'pending' && <button className="small" onClick={() => confirm(r)}><Check size={14} /> Confirm</button>}
              {canEdit(r) && <button className="small" onClick={() => setForm({ id: r.id, fixture_id: r.fixture_id, home_score: r.home_score, away_score: r.away_score, status: r.status })}><Pencil size={14} /> Edit</button>}
              {isAdmin && <button className="small danger" onClick={() => remove(r)}><Trash2 size={14} /> Delete</button>}
            </div>
          </article>
        ))}
        {!list.loading && !list.data.length && <p className="muted">No results found.</p>} 
      </div>
      <Pager page={list.page} total={list.total} perPage={list.per_page} onPage={list.setPage} />
    </section>
  )
}
