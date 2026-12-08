import { useEffect, useRef, useState } from 'react'
import { Layers, Pencil, Plus, Trash2, Users, X } from 'lucide-react'
import { http } from '../http'
import { usePaged, Pager, Msg } from '../ui'

const blank = { id: null, name: '', short_name: '', division: 'A' }

function Roster({ team, canEdit, onClose }) {
  const [players, setPlayers] = useState([])
  const [form, setForm] = useState({ full_name: '', jersey_no: '', position: '' })
  const [msg, setMsg] = useState(null)

  const load = () => http.get(`players.php?team_id=${team.id}`).then((r) => setPlayers(r.data)).catch((e) => setMsg({ text: e.message, bad: true }))
  useEffect(() => { load() }, [team.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function add(e) {
    e.preventDefault()
    try {
      await http.post('players.php', { ...form, team_id: team.id })
      setForm({ full_name: '', jersey_no: '', position: '' })
      setMsg(null); load()
    } catch (err) { setMsg({ text: err.message, bad: true }) }
  }
  async function remove(p) {
    if (!window.confirm(`Remove ${p.full_name}?`)) return
    try { await http.del(`players.php?id=${p.id}`); load() } catch (err) { setMsg({ text: err.message, bad: true }) }
  }

  return (
    <div className="card">
      <div className="row"><h3>{team.name} roster</h3><button className="link" onClick={onClose}><X size={16} /> Close</button></div>
      <Msg msg={msg} />
      <ul className="plain">
        {players.map((p) => (
          <li key={p.id}>
            <span>#{p.jersey_no} {p.full_name} <small className="muted">{p.position}</small></span>
            {canEdit && <button className="danger small" onClick={() => remove(p)}><Trash2 size={14} /> Remove</button>}
          </li>
        ))}
        {!players.length && <li className="muted">No players yet.</li>}
      </ul>
      {canEdit && (
        <form onSubmit={add} className="grid">
          <input placeholder="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          <input placeholder="Jersey #" type="number" min="0" max="99" value={form.jersey_no} onChange={(e) => setForm({ ...form, jersey_no: e.target.value })} required />
          <input placeholder="Position" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
          <button type="submit">Add player</button>
        </form>
      )}
    </div>
  )
}

export default function Teams({ user }) {
  const isAdmin = user.role === 'admin'
  const [q, setQ] = useState('')
  const [division, setDivision] = useState('')
  const list = usePaged('teams.php', { q, division })
  const [form, setForm] = useState(null)
  const [roster, setRoster] = useState(null)
  const [msg, setMsg] = useState(null)
  const formRef = useRef(null)
  const listRef = useRef(null)
  const rosterRef = useRef(null)
  const canEdit = (t) => isAdmin || Number(user.team_id) === Number(t.id)

  useEffect(() => {
    if (form?.id) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [form])

  useEffect(() => {
    if (roster) rosterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [roster])

  function showList() { requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }

  async function save(e) {
    e.preventDefault()
    try {
      if (form.id) await http.put(`teams.php?id=${form.id}`, form)
      else await http.post('teams.php', form)
      setForm(null); setMsg({ text: 'Saved.', bad: false }); list.reload(); showList()
    } catch (err) { setMsg({ text: err.message, bad: true }) }
  }
  async function remove(t) {
    if (!window.confirm(`Archive ${t.name}? It will be hidden and can be restored from History.`)) return
    try { await http.del(`teams.php?id=${t.id}`); setMsg({ text: 'Archived.', bad: false }); list.reload(); showList() }
    catch (err) { setMsg({ text: err.message, bad: true }) }
  }

  return (
    <section className="page" data-page="teams">
      <div className="row"><h2>Teams</h2>{isAdmin && <button onClick={() => setForm({ ...blank })}><Plus size={16} /> Add team</button>}</div>
      <div className="grid">
        <input placeholder="Search name or short name" value={q} onChange={(e) => setQ(e.target.value)} />
        <input placeholder="Division" value={division} onChange={(e) => setDivision(e.target.value)} />
      </div>
      <Msg msg={msg} />
      {list.error && <Msg msg={{ text: list.error, bad: true }} />}

      {form && (
        <form ref={formRef} className="card grid" onSubmit={save}>
          <input placeholder="Team name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input placeholder="Short name" maxLength="10" value={form.short_name} onChange={(e) => setForm({ ...form, short_name: e.target.value })} required />
          {isAdmin && <input placeholder="Division" value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value })} required />}
          <button type="submit">Save</button>
          <button type="button" className="link" onClick={() => setForm(null)}>Cancel</button>
        </form>
      )}

      {roster && <div ref={rosterRef}><Roster team={roster} canEdit={canEdit(roster)} onClose={() => setRoster(null)} /></div>}

      <div className="team-grid" ref={listRef}>
        {list.data.map((t) => (
          <article className="team-card" key={t.id}>
            <span className="badge-team lg">{t.short_name}</span>
            <h3>{t.name}</h3>
            <span className="chip"><Layers size={13} aria-hidden="true" /> Division {t.division}</span>
            <div className="actions">
              <button className="small" onClick={() => setRoster(t)}><Users size={14} /> Roster</button>
              {canEdit(t) && <button className="small" onClick={() => setForm({ ...t })}><Pencil size={14} /> Edit</button>}
              {isAdmin && <button className="small danger" onClick={() => remove(t)}><Trash2 size={14} /> Delete</button>}
            </div>
          </article>
        ))}
        {!list.loading && !list.data.length && <p className="muted">No teams found.</p>}
      </div>
      <Pager page={list.page} total={list.total} perPage={list.per_page} onPage={list.setPage} />
    </section>
  )
} 
