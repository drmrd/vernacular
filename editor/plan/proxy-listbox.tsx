import './plan-overlay.css'
import type { FocusEvent, ReactElement } from 'react'
import { EntityProxy } from './entity-proxy'
import type { OverlayEntity } from './overlay-entities'
import type { OverlayKeyboard } from './use-overlay-keyboard'
import { worldToScreen, type Viewport } from './viewport'

interface ProxyLayerProps {
  entities: readonly OverlayEntity[]
  viewport: Viewport
  focusIndex: number
  onSelect: OverlayKeyboard['onSelect']
}

// One keyboard/AT proxy per selectable entity, positioned in screen space, with the
// roving tabindex landing on the focused entry.
function ProxyLayer({ entities, viewport, focusIndex, onSelect }: ProxyLayerProps): ReactElement {
  return (
    <>
      {entities.map((entity, index) => (
        <EntityProxy
          key={entity.id}
          entity={entity}
          screen={worldToScreen(entity.anchor, viewport)}
          tabIndex={index === focusIndex ? 0 : -1}
          onSelect={onSelect}
        />
      ))}
    </>
  )
}

// Ignore focus moving between the overlay's own proxies; only a move outside the
// container hides the tooltip.
function focusLeftContainer(event: FocusEvent<HTMLDivElement>): boolean {
  return !event.currentTarget.contains(event.relatedTarget)
}

/** The accessible name of the plan's listbox of entity proxies. */
export const PLAN_ENTITIES_LABEL = 'Plan entities'

export interface ProxyListboxProps {
  entities: readonly OverlayEntity[]
  viewport: Viewport
  keyboard: OverlayKeyboard
  onFocusChange: (focused: boolean) => void
}

// The listbox wrapping the entity proxies. It renders only when there are entities
// so an empty listbox (which has no option children) never reaches the accessibility
// tree, and it holds the roving-focus container ref and keyboard handler.
export function ProxyListbox({
  entities,
  viewport,
  keyboard,
  onFocusChange,
}: ProxyListboxProps): ReactElement | null {
  if (entities.length === 0) {
    return null
  }
  return (
    <div
      ref={keyboard.containerRef}
      role="listbox"
      aria-label={PLAN_ENTITIES_LABEL}
      aria-multiselectable="true"
      tabIndex={-1}
      onKeyDown={keyboard.onKeyDown}
      onFocus={(event) => {
        keyboard.onFocus(event)
        onFocusChange(true)
      }}
      onBlur={(event) => focusLeftContainer(event) && onFocusChange(false)}
    >
      <ProxyLayer
        entities={entities}
        viewport={viewport}
        focusIndex={keyboard.focusIndex}
        onSelect={keyboard.onSelect}
      />
    </div>
  )
}
