import { useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from 'react'

import { useSceneChromeHidden } from './scene-chrome-context'
import { useKeptFocus } from './use-kept-focus'
import { useProxyRovingFocus, type ProxyRovingFocus } from './use-proxy-roving-focus'

export interface EntityProxy {
  id: string
  label: string
  x: number
  y: number
}

interface SceneProxyOverlayProps {
  proxies: EntityProxy[]
  selectedIds: ReadonlySet<string>
  onSelect: (id: string, additive: boolean) => void
}

function isActivation(key: string): boolean {
  return key === 'Enter' || key === ' ' || key === 'Spacebar'
}

function selectionAnnouncement(
  proxies: readonly EntityProxy[],
  selectedIds: ReadonlySet<string>,
): string {
  const names = proxies.filter((proxy) => selectedIds.has(proxy.id)).map((proxy) => proxy.label)
  return names.length === 0 ? 'No entity selected' : `Selected: ${names.join(', ')}`
}

interface OptionProps {
  proxy: EntityProxy
  selected: boolean
  tabIndex: number
  onSelect: (id: string, additive: boolean) => void
}

function EntityProxyOption({ proxy, selected, tabIndex, onSelect }: OptionProps) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!isActivation(event.key)) return
    event.preventDefault()
    onSelect(proxy.id, event.shiftKey || event.metaKey || event.ctrlKey)
  }
  return (
    <div
      role="option"
      aria-label={proxy.label}
      aria-selected={selected}
      tabIndex={tabIndex}
      onKeyDown={onKeyDown}
      // pointer-events none keeps the canvas underneath receiving the pointer pick; the
      // proxies are the keyboard and screen-reader surface, reached by focus, not the mouse.
      // The name rides on aria-label so the accessibility tree keeps it without painting
      // text over the opaque 3D view (mirrors the 2D editor/plan/entity-proxy.tsx).
      style={{ position: 'absolute', left: proxy.x, top: proxy.y, pointerEvents: 'none' }}
    />
  )
}

/**
 * Keeps the focus in the 3D view when the focused entry goes. The entry that has the tab stop now is
 * the neighbor, and it takes the focus; the group takes it when none of the old entries is left.
 */
function useGroupFocus(ids: readonly string[], listRef: RefObject<HTMLDivElement | null>) {
  const ref = useRef<HTMLDivElement>(null)
  const committedIds = useRef(ids)

  const keptFocus = useKeptFocus<HTMLDivElement>(() => {
    const hasNeighbor = committedIds.current.some((id) => ids.includes(id))
    const neighbor = listRef.current?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')
    const heir = hasNeighbor ? neighbor : ref.current
    heir?.focus()
  })

  // After the hook above, which reads the entries of the commit before this one.
  useLayoutEffect(() => {
    committedIds.current = ids
  })

  return { ref, ...keptFocus }
}

interface ProxyListProps extends SceneProxyOverlayProps {
  roving: ProxyRovingFocus
}

function ProxyList({ proxies, selectedIds, onSelect, roving }: ProxyListProps) {
  return (
    <div
      ref={roving.containerRef}
      role="listbox"
      aria-label="3D entities"
      aria-multiselectable="true"
      tabIndex={-1}
      onKeyDown={roving.onKeyDown}
      onFocus={roving.onFocus}
    >
      {proxies.map((proxy, index) => (
        <EntityProxyOption
          key={proxy.id}
          proxy={proxy}
          selected={selectedIds.has(proxy.id)}
          tabIndex={index === roving.focusIndex ? 0 : -1}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

/**
 * The keyboard and screen-reader surface over the opaque 3D canvas: one focusable, labeled
 * option per entity at its projected screen position, with a roving tab order, plus a
 * polite live region naming the selection. The container takes no pointer events (the
 * pointer pick stays on the canvas), and it takes the focus only when the focused option goes
 * and leaves no neighbor. Coverage tested in jsdom; the live projection and mounting are glue.
 */
export function SceneProxyOverlay(props: SceneProxyOverlayProps) {
  const { proxies, selectedIds } = props
  const ids = proxies.map((proxy) => proxy.id)
  const roving = useProxyRovingFocus(ids)
  const groupFocus = useGroupFocus(ids, roving.containerRef)
  const chromeHidden = useSceneChromeHidden()
  if (chromeHidden) return null
  return (
    <div
      className="scene-proxy-overlay"
      role="group"
      aria-label="3D elements"
      tabIndex={-1}
      // The scene pane clips what lies outside it, so the focus ring is drawn inside.
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', outlineOffset: '-2px' }}
      {...groupFocus}
    >
      {proxies.length > 0 ? <ProxyList {...props} roving={roving} /> : null}
      <div role="status" aria-live="polite">
        {selectionAnnouncement(proxies, selectedIds)}
      </div>
    </div>
  )
}
