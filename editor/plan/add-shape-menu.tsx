import { useId } from 'react'
import { Button, useMenuButton } from '../design-system'
import '../design-system/menu-surface.css'
import type { StartingShape } from '../paint/finish-area-shapes'
import './finish-section.css'
import './finish-areas-section.css'

interface AddShapeMenuProps {
  label: string
  /** The name by which the finish areas section gives the button the focus. */
  areaControl: string
  shapes: readonly StartingShape[]
  onAdd: (shape: StartingShape) => void
}

/** A button that opens the list of the shapes that an area or a part of it can start as. */
export function AddShapeMenu({ label, areaControl, shapes, onAdd }: AddShapeMenuProps) {
  const menu = useMenuButton<HTMLDivElement>()
  const reasonId = useId()
  return (
    <div ref={menu.containerRef}>
      <Button data-area-control={areaControl} {...menu.triggerProps}>
        {label}
      </Button>
      {menu.open && (
        <ul className="ds-menu-surface" {...menu.menuProps}>
          {shapes.map((shape) => {
            const reason = shape.unavailableReason
            const describedBy = reason === undefined ? undefined : `${reasonId}-${shape.id}`
            return (
              <li key={shape.id} role="none">
                <Button
                  role="menuitem"
                  className="ds-menu-surface__row finish-areas__shape"
                  aria-disabled={reason === undefined ? undefined : true}
                  aria-describedby={describedBy}
                  onClick={() => reason === undefined && menu.choose(() => onAdd(shape))}
                >
                  <span>{shape.label}</span>
                  <span className="finish-section__hint">{shape.description}</span>
                </Button>
                {reason !== undefined && (
                  <span id={describedBy} className="finish-section__hint finish-areas__reason">
                    {reason}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
