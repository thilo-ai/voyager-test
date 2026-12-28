import { useEffect, useState } from 'react'

/** The current Unix time in seconds, updated many times a second, or once a second with reduced motion. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now() / 1000)
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = setInterval(() => {
      if (!document.hidden) setNow(Date.now() / 1000)
    }, calm ? 1000 : 60)
    return () => clearInterval(id)
  }, [])
  return now
}
