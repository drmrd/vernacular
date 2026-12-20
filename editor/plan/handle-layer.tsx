import type { ReactElement } from 'react'
import { sameElement } from '../../core'
import { ElementHandleProxies } from './element-handle-proxies'
import type { HandleTarget } from './handle-move'
import type { OverlayEntity } from './overlay-entities'
import { useHandleKeys } from './use-handle-keys'
import type { Viewport } from './viewport'

interface TargetHandleProxiesProps {
  target: HandleTarget
  entity: OverlayEntity
  viewport: Viewport
  onEscape: () => void
}

function TargetHandleProxies({
  target,
  entity,
  viewport,
  onEscape,
}: TargetHandleProxiesProps): ReactElement {
  const moveByKey = useHandleKeys(target)
  return (
    <ElementHandleProxies
      handles={target.handles}
      elementLabel={entity.label}
      viewport={viewport}
      onMove={moveByKey}
      onEscape={onEscape}
    />
  )
}

interface HandleLayerProps {
  target: HandleTarget | undefined
  entities: readonly OverlayEntity[]
  viewport: Viewport
  /** Puts the focus on the proxy of the entity at the index. */
  focusProxy: (index: number) => void
}

/**
 * The buttons of the handles on the plan. They stand next to the listbox in the tab order, and
 * Escape on one returns the focus to the proxy of the element.
 */
export function HandleLayer({
  target,
  entities,
  viewport,
  focusProxy,
}: HandleLayerProps): ReactElement | null {
  const index = entities.findIndex(({ element }) => target && sameElement(element, target.ref))
  const entity = entities[index]
  if (target === undefined || entity === undefined) return null
  return (
    <TargetHandleProxies
      target={target}
      entity={entity}
      viewport={viewport}
      onEscape={() => focusProxy(index)}
    />
  )
}
