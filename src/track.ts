import { useEffect } from 'preact/hooks'
import type { DetailOf, TrackedName } from '../shared/analytics'
import * as api from './api'

/** Counting is never worth an error message, and Dom's own visits are not counted. */
export async function track<N extends TrackedName>(name: N, detail: DetailOf<N>) {
  try {
    if (api.sessionRole() !== 'admin') await api.track(name, detail)
  } catch {
    return
  }
}

export function usePageView(page: DetailOf<'page-view'>) {
  useEffect(() => {
    // A Home Screen app stays loaded for days, so coming back to it counts too.
    const view = () => {
      if (document.visibilityState === 'visible') void track('page-view', page)
    }
    view()
    document.addEventListener('visibilitychange', view)
    return () => document.removeEventListener('visibilitychange', view)
  }, [page])
}
