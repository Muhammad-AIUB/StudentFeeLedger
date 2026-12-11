import { useCallback, useEffect, useRef, useState } from "react"
import { ApiError } from "./client"

type Dep = string | number | boolean | null | undefined

interface State<T> {
  key: string
  tick: number
  data?: T
  error?: ApiError
}

/**
 * Runs `fetcher` when `deps` change (primitives only) and exposes loading / error / data.
 * - In-flight requests are aborted when deps change or the component unmounts.
 * - `reload()` refetches but keeps showing the current data meanwhile (no flash).
 * - Data for a previous `deps` value is never returned, so a branch/date change cannot show stale rows.
 * - `fetcher` may be an inline closure: only `deps` and `enabled` trigger a request.
 */
export function useApi<T>(fetcher: (signal: AbortSignal) => Promise<T>, deps: readonly Dep[], enabled = true) {
  const key = deps.join("|")
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher
  })
  const [tick, setTick] = useState(0)
  // `state` describes the last *finished* request; a request is in flight whenever it differs from (key, tick).
  const [state, setState] = useState<State<T>>({ key: "", tick: -1 })

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    fetcherRef.current(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ key, tick, data })
      },
      (err: unknown) => {
        if (controller.signal.aborted) return
        const error = err instanceof ApiError ? err : new ApiError("Something went wrong. Please try again.")
        setState((s) => ({ key, tick, data: s.key === key ? s.data : undefined, error }))
      },
    )
    return () => controller.abort()
  }, [key, tick, enabled])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  const sameKey = state.key === key
  const loading = enabled && (!sameKey || state.tick !== tick)
  return {
    data: enabled && sameKey ? state.data : undefined,
    error: enabled && sameKey && !loading ? state.error : undefined,
    loading,
    reload,
  }
}
