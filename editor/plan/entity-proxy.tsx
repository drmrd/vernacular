import './plan-overlay.css'
import type { KeyboardEvent, ReactElement } from 'react'
import { isActivationKey } from './activation-keys'
import type { OverlayEntity } from './overlay-entities'
import type { ScreenPoint } from './viewport'

export interface EntityProxyProps {
  entity: OverlayEntity
  screen: ScreenPoint
  tabIndex: 0 | -1
  /** Enter or Space on the proxy. Absent: the armed tool takes these keys. */
  onSelect: ((id: string, additive: boolean) => void) | undefined
}

export function EntityProxy({
  entity,
  screen,
  tabIndex,
  onSelect,
}: EntityProxyProps): ReactElement {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (onSelect && isActivationKey(event)) {
      event.preventDefault()
      onSelect(entity.id, event.shiftKey)
    }
  }

  return (
    <div
      role="option"
      aria-label={entity.label}
      aria-selected={entity.selected}
      tabIndex={tabIndex}
      className="plan-overlay__proxy"
      style={{ position: 'absolute', left: screen.x, top: screen.y }}
      onKeyDown={handleKeyDown}
    />
  )
}
