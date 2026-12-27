import { useRovingEntries, type RovingEntries } from './use-roving-entries'

export type ProxyRovingFocus = Pick<
  RovingEntries,
  'focusIndex' | 'containerRef' | 'onFocus' | 'focusEntry' | 'onKeyDown'
>

/** Roving-tabindex focus for the 3D proxy options, which goes around at the ends of the list. */
export function useProxyRovingFocus(ids: readonly string[]): ProxyRovingFocus {
  const { focusIndex, containerRef, onFocus, focusEntry, onKeyDown } = useRovingEntries(ids, 'wrap')

  return { focusIndex, containerRef, onFocus, focusEntry, onKeyDown }
}
