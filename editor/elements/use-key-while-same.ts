import { useState } from 'react'
import type { SceneGraph } from '../../core'

/**
 * A count for a React key that goes up when `now` is no longer the thing of the render before. It
 * takes the new graph at each change, so the next comparison starts from there.
 */
export function useKeyWhileSame<Thing extends { readonly graph: SceneGraph }>(
  now: Thing,
  isSame: (before: Thing, after: Thing) => boolean,
): number {
  const [seen, setSeen] = useState({ thing: now, count: 0 })
  const staysSame = isSame(seen.thing, now)
  if (staysSame && seen.thing.graph === now.graph) return seen.count
  const count = staysSame ? seen.count : seen.count + 1
  setSeen({ thing: now, count })
  return count
}
