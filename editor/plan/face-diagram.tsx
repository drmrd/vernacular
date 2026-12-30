import type { ReactElement } from 'react'
import type { FacePolygon, UnitPreferences } from '../../core'
import {
  cornersOfRectangle,
  cornersOfShape,
  handlesOf,
  KEYS_DESCRIPTION,
  pathOfPolygons,
  type FaceRectangle,
  type FaceShape,
  type FaceSize,
} from './face-diagram-geometry'
import { HandleDiagram } from './handle-diagram'

export interface FaceDiagramProps {
  /** The extent of the face, in millimeters. */
  face: FaceSize
  /** Doors and windows, as rectangles in face millimeters. */
  openings: readonly FaceRectangle[]
  /** The other areas on the face, drawn faintly. */
  others: readonly FacePolygon[]
  /** The edited part, resolved to face millimeters. */
  shape: FaceShape
  /** Called once at the end of a drag and once for each key that changes the shape. */
  onChange: (shape: FaceShape) => void
  preferences: UnitPreferences
}

/**
 * A small drawing of a wall face, as a person sees it with the floor at the bottom, that edits one
 * part of a finish region.
 */
export function FaceDiagram(props: FaceDiagramProps): ReactElement {
  const { face, openings, others, shape, onChange, preferences } = props
  return (
    <HandleDiagram
      label="Diagram of the wall face"
      keys={KEYS_DESCRIPTION[shape.kind]}
      targets={{ face, openings, others }}
      handlesOf={(edited, read) => handlesOf(edited, face, read)}
      drawingOf={(shown) => (
        <>
          <path className="face-diagram__others" d={pathOfPolygons(others, face)} />
          <path className="face-diagram__shape" d={pathOfPolygons([cornersOfShape(shown)], face)} />
          <path
            className="face-diagram__openings"
            d={pathOfPolygons(openings.map(cornersOfRectangle), face)}
          />
        </>
      )}
      {...{ shape, onChange, preferences }}
    />
  )
}
