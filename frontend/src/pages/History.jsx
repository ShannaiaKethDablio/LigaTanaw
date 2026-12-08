import { useEffect, useState } from 'react'
import { http } from '../http'
import { Msg } from '../ui'

export default function History({ user }) {
  const isAdmin=user?.role==='admin'
  const [rows,setRows]=useState([]); const [msg,setMsg]=useState(null)
  const [searchDate,setSearchDate]=useState('')
  const filteredRows=searchDate ? rows.filter((r)=>String(r.created_at||'').slice(0,10)===searchDate) : rows
  async function load(){ try { const r=await http.get('history.php'); setRows(r.data); setMsg(null) } catch(e){setMsg({text:e.message,bad:true})} }
  useEffect(()=>{load()},[])
  async function act(id,action){
    const label=action==='restore'?'Restore this item?':'Permanently delete this item? This cannot be undone.'
    if(!window.confirm(label)) return
    try { await http.post('history.php',{id,action}); await load() } catch(e){setMsg({text:e.message,bad:true})}
  }
  function itemLabel(r){
    const s=r.snapshot||{}
    if(r.entity_type==='team') return s.name||`Team #${r.entity_id}`
    if(r.entity_type==='player') return s.full_name||`Player #${r.entity_id}`
    if(r.entity_type==='fixture') return `Round ${s.round ?? '?'} fixture #${r.entity_id}`
    if(r.entity_type==='result') return `Result ${s.home_score ?? '?'}–${s.away_score ?? '?'} (#${r.entity_id})`
    return `#${r.entity_id}`
  }
  return <section className="page">
    <div className="row"><h2>History</h2></div><Msg msg={msg}/>
    <div className="card history-table-wrap">
      <div className="history-search">
        <label htmlFor="history-date">Search by date<input id="history-date" type="date" value={searchDate} onChange={(e)=>setSearchDate(e.target.value)} /></label>
        {searchDate&&<button className="link" type="button" onClick={()=>setSearchDate('')}>Clear date</button>}
      </div>
      <table className="history-table"><thead><tr><th>Who</th><th>What action</th><th>Page</th><th>Date and Time</th><th>{isAdmin?'Archive controls':'Status'}</th></tr></thead>
      <tbody>{filteredRows.map((r)=><tr key={r.id}><td>{r.actor_name} <small className="muted">({r.actor_role})</small></td><td>{r.action} · {itemLabel(r)}</td><td>{r.page_name}</td><td>{r.created_at}</td>
        <td>{r.action==='Archive/Delete' ? (isAdmin ? <div className="actions history-actions"><button className="small" disabled={!!r.restored_at||!!r.permanently_deleted_at} onClick={()=>act(r.id,'restore')}>Restore</button><button className="small danger" disabled={!!r.restored_at||!!r.permanently_deleted_at} onClick={()=>act(r.id,'permanent')}>Delete Permanently</button>{r.restored_at&&<small>Restored</small>}{r.permanently_deleted_at&&<small>Permanently deleted</small>}</div> : (r.restored_at?'Restored':r.permanently_deleted_at?'Permanently deleted':'Archived')) : '—'}</td>
      </tr>)}{!filteredRows.length&&<tr><td colSpan="5" className="muted">{rows.length?'No history recorded for this date.':'No history recorded yet.'}</td></tr>}</tbody></table></div>
  </section>
}
