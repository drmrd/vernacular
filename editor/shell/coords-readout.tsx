import type { ReactElement } from 'react'
import { useEditorSession } from '../../bridge'
import { preferencesForUnits } from '../../core'
import { coordinateCells, coordinateReserve } from '../plan/format-coords'
import { usePointerReadout } from '../plan/pointer-readout'

const MINUS_SIGN = '−'
const EMPTY_AXIS = { sign: '', magnitude: '' }

interface SlotProps {
  readonly className: string
  readonly live: string
  readonly reserve: readonly string[]
}

/**
 * One slot of a coordinate cell: the live text stacked over hidden ghosts of the widest
 * values it can print, so the slot is as wide as its widest reserve whatever the value.
 */
function Slot({ className, live, reserve }: SlotProps): ReactElement {
  return (
    <span className={`status-bar__coords-slot ${className}`}>
      <span>{live}</span>
      {reserve.map((ghost) => (
        <span key={ghost} className="status-bar__coords-ghost" aria-hidden="true">
          {ghost}
        </span>
      ))}
    </span>
  )
}

interface CellProps {
  readonly sign: string
  readonly magnitude: string
  readonly reserve: readonly string[]
}

function Cell({ sign, magnitude, reserve }: CellProps): ReactElement {
  return (
    <span className="status-bar__coords-cell">
      <Slot className="status-bar__coords-sign" live={sign} reserve={[MINUS_SIGN]} />
      <Slot className="status-bar__coords-magnitude" live={magnitude} reserve={reserve} />
    </span>
  )
}

/**
 * The status-bar coordinate readout: the cursor's world position in project units.
 * Each axis is a sign slot and a magnitude slot that reserve their widest text, so the
 * footprint holds still for any value and while the pointer is off the canvas. It
 * subscribes to the pointer-readout value alone, so a cursor move repaints this text
 * without touching the canvas.
 */
export function CoordsReadout(): ReactElement {
  const world = usePointerReadout()
  const session = useEditorSession()
  const preferences = preferencesForUnits(session.getProject().meta.units)
  const reserve = coordinateReserve(preferences)
  const { x, y } =
    world === null ? { x: EMPTY_AXIS, y: EMPTY_AXIS } : coordinateCells(world, preferences)
  return (
    <>
      <Cell {...x} reserve={reserve} />
      {', '}
      <Cell {...y} reserve={reserve} />
    </>
  )
}
