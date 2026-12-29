import { useState } from 'react'
import { isSameFace, type UnitPreferences, type WallFaceId } from '../../core'
import { Button } from '../design-system'
import type { Band, Outline } from '../paint/finish-area-shapes'
import { bandMovedTo, bandShape, cornerPlaces, cornersMovedTo, type BandFace } from './face-anchors'
import type { FaceBackdrop } from './face-backdrops'
import { FaceDiagram } from './face-diagram'
import { cornersOfShape, type FaceShape } from './face-diagram-geometry'
import { coversWall, faceKey } from './face-runs'
import type { NamedWall } from './finish-area-walls'
import './finish-section.css'
import './finish-areas-section.css'

export interface FinishAreaDiagramProps {
  part: Band | Outline
  /** The walls of the scope in order. */
  walls: readonly NamedWall[]
  /** The wall that the diagram of a band opens on. Absent, that is the first one it covers. */
  startFace?: WallFaceId | undefined
  /** What the diagram of a face shows behind the part. Without it, there is no diagram. */
  backdropOf?: ((face: WallFaceId) => FaceBackdrop | undefined) | undefined
  /** The height of the scope. Without it, there is no diagram. */
  scopeHeightMm?: number | undefined
  preferences: UnitPreferences
  onChange: (part: Band | Outline) => void
}

function shapeOnFace(part: Band | Outline, on: BandFace): FaceShape {
  return part.kind === 'band'
    ? bandShape(part, on)
    : { kind: 'outline', corners: cornerPlaces(part.corners, on) }
}

function partAfter(shape: FaceShape, part: Band | Outline, on: BandFace): Band | Outline {
  return part.kind === 'band'
    ? bandMovedTo(shape, part, on)
    : { ...part, corners: cornersMovedTo(cornersOfShape(shape), part.corners, on) }
}

interface WallDiagramProps extends Omit<FinishAreaDiagramProps, 'startFace'> {
  wall: NamedWall
}

/** The part on one wall. */
function WallDiagram(props: WallDiagramProps) {
  const { part, wall, walls, backdropOf, scopeHeightMm, preferences, onChange } = props
  const backdrop = backdropOf?.(wall.face)
  if (backdrop === undefined || scopeHeightMm === undefined) return null
  const size = { widthMm: wall.lengthMm, heightMm: scopeHeightMm }
  const on = { face: wall.face, size, walls }
  return (
    <FaceDiagram
      {...backdrop}
      face={size}
      shape={shapeOnFace(part, on)}
      preferences={preferences}
      onChange={(shape) => onChange(partAfter(shape, part, on))}
    />
  )
}

/** The diagram of a part on a wall that has it, and buttons to the other walls that have it. */
export function FinishAreaDiagram({ startFace, ...props }: FinishAreaDiagramProps) {
  const { part, walls } = props
  const [lastShown, setLastShown] = useState(startFace)
  const drawn = walls.filter(({ face }) =>
    part.kind === 'band' ? coversWall(part.run, face) : isSameFace(part, face),
  )
  const index = drawn.findIndex(({ face }) => lastShown && isSameFace(lastShown, face))
  const shown = Math.max(index, 0)
  const wall = drawn[shown]
  if (wall === undefined) return null
  const step = (by: 1 | -1): void => setLastShown(drawn.at((shown + by) % drawn.length)?.face)
  return (
    <div>
      {drawn.length > 1 && (
        <div className="finish-areas__row">
          <Button onClick={() => step(-1)}>Previous wall</Button>
          <Button onClick={() => step(1)}>Next wall</Button>
          <span role="status" className="finish-section__hint">
            {wall.name}
          </span>
        </div>
      )}
      <WallDiagram {...props} key={faceKey(wall.face)} wall={wall} />
    </div>
  )
}
