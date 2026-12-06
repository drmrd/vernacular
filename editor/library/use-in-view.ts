import { useEffect, useState, type RefObject } from 'react'

/** True once the element has been in view; true at once where IntersectionObserver is absent. */
export function useInView(ref: RefObject<Element | null>): boolean {
  const observable = typeof IntersectionObserver !== 'undefined'
  const [inView, setInView] = useState(!observable)

  useEffect(() => {
    const element = ref.current
    if (!observable || inView || !element) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setInView(true)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, observable, inView])

  return inView
}
