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
  return (
    <div ref={menu.containerRef}>
      <Button data-area-control={areaControl} {...menu.triggerProps}>
        {label}
      </Button>
      {menu.open && (
        <ul className="ds-menu-surface" {...menu.menuProps}>
          {shapes.map((shape) => (
            <ShapeEntry
              key={shape.id}
              shape={shape}
              onChoose={() => menu.choose(() => onAdd(shape))}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

interface ShapeEntryProps {
  shape: StartingShape
  onChoose: () => void
}

/** A shape of the menu. It stays in the menu, with the reason, while it cannot be added. */
function ShapeEntry({ shape, onChoose }: ShapeEntryProps) {
  const reasonId = useId()
  const isUnavailable = shape.unavailableReason !== undefined
  return (
    <li role="none">
      <Button
        role="menuitem"
        className="ds-menu-surface__row finish-areas__shape"
        aria-disabled={isUnavailable ? true : undefined}
        aria-describedby={isUnavailable ? reasonId : undefined}
        onClick={() => {
          if (!isUnavailable) onChoose()
        }}
      >
        <span>{shape.label}</span>
        <span className="finish-section__hint">{shape.description}</span>
      </Button>
      {isUnavailable && (
        <span id={reasonId} className="finish-section__hint finish-areas__reason">
          {shape.unavailableReason}
        </span>
      )}
    </li>
  )
}
