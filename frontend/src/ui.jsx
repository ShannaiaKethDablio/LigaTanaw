import { useCallback, useEffect, useState } from 'react'
import { Ban, Check, Clock } from 'lucide-react'
import { http } from './http'

// Loads a paginated list (20 per page from the API). Filters reset the page to 1.
export function usePaged(path, params, debounceMs = 250) {
  const [debouncedParams, setDebouncedParams] = useState(params)
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ data: [], total: 0, per_page: 20, loading: true, error: '' })

  const rawKey = JSON.stringify(params)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedParams(params)
    }, debounceMs)
    return () => clearTimeout(timer)
  }, [rawKey, debounceMs])

  const key = JSON.stringify(debouncedParams)

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }))
    try {
      const qs = new URLSearchParams()
      Object.entries({ ...debouncedParams, page }).forEach(([k, v]) => { if (v !== '' && v != null) qs.set(k, v) })
      const r = await http.get(`${path}?${qs}`)
      setState({ data: r.data, total: r.total, per_page: r.per_page, loading: false, error: '' })
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, page])

  useEffect(() => { load() }, [load])
  useEffect(() => { setPage(1) }, [key])
  return { ...state, page, setPage, reload: load }
}

// Only shows when there is more than one page (i.e. more than 20 records).
export function Pager({ page, total, perPage, onPage }) {
  const pages = Math.ceil(total / perPage)
  if (pages <= 1) return null
  return (
    <div className="pager">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
      <span>Page {page} of {pages}</span>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  )
}

export function Msg({ msg }) {
  if (!msg || !msg.text) return null
  return <p className={msg.bad ? 'msg bad' : 'msg ok'}>{msg.text}</p>
}

// Status pill with a small icon (scheduled / completed / cancelled / pending / confirmed)
const STATUS_ICON = { scheduled: Clock, pending: Clock, completed: Check, confirmed: Check, cancelled: Ban }
export function StatusPill({ status }) {
  const Icon = STATUS_ICON[status] || Clock
  return <span className={`pill ${status}`}><Icon size={12} aria-hidden="true" /> {status}</span>
}
