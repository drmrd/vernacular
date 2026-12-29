import type { ReactElement } from 'react'
import type { UnitPreferences } from '../../core'
import type { CeilingBackdrop, CeilingPlan } from '../paint/ceiling-plan'
import { ceilingHandlesOf, type CeilingPart } from './ceiling-diagram-geometry'
import { ceilingDrawing } from './ceiling-places'
import { KEYS_DESCRIPTION, pathOfPolygons } from './face-diagram-geometry'
import { HandleDiagram } from './handle-diagram'
import { edgesAround } from './piece-edges'

export interface CeilingDiagramProps {
  part: CeilingPart
  ceiling: CeilingPlan
  backdrop: CeilingBackdrop
  preferences: UnitPreferences
  onChange: (part: CeilingPart) => void
}

/** A small drawing of the ceiling of a room in plan, that edits one part of a finish region. */
export function CeilingDiagram(props: CeilingDiagramProps): ReactElement {
  const { part, ceiling, backdrop, preferences, onChange } = props
  const drawing = ceilingDrawing(ceiling)
  const { size, onDrawing } = drawing
  const { outline, holes } = drawing.ceiling
  const others = onDrawing(backdrop.others)
  return (
    <HandleDiagram
      label="Diagram of the ceiling"
      keys={KEYS_DESCRIPTION[part.kind === 'ceiling-outline' ? 'outline' : 'band']}
      targets={{ face: size, openings: [], others }}
      shape={part}
      handlesOf={(edited, read) => ceilingHandlesOf(edited, drawing, read)}
      drawingOf={(shown) => {
        const pieces = onDrawing(backdrop.piecesOf(shown))
        const edges = edgesAround(pieces).map(({ from, to }) => [from, to])
        return (
          <>
            <path className="face-diagram__room" d={pathOfPolygons([outline, ...holes], size)} />
            <path className="face-diagram__others" d={pathOfPolygons(others, size)} />
            <path className="face-diagram__pieces" d={pathOfPolygons(pieces, size)} />
            <path className="face-diagram__edges" d={pathOfPolygons(edges, size)} />
          </>
        )
      }}
      {...{ preferences, onChange }}
    />
  )
}
