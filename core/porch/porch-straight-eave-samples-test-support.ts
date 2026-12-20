/* eslint-disable no-magic-numbers -- the corners of the sample outline are its coordinates */
import { createPorch, type NewPorchEdge } from './create-porch'
import type { Porch } from '../model/porch'
import { clockwiseForm } from './porch-samples-test-support'

const DECK_DROP_MM = 450
const PLATE_HEIGHT_MM = 2400
const ROOF_PITCH = 0.25
const ROOF_OVERHANG_MM = 300

function edge(id: string, [x, y]: [number, number], attached = false): NewPorchEdge {
  return { id, start: { x, y }, kind: attached ? 'attached' : 'open' }
}

/**
 * A porch around all four sides of the example building (0, 0) to (10000, 6000) with one gap in the
 * north: a C with arms 2000 deep, whose open ends stand at x = 4000 and x = 5000 on the north side.
 * Its south, east, and west eaves each run straight along more than one roof body.
 */
export function fourSidedPorchWithGap(overrides: Partial<Porch> = {}): Porch {
  const porch = createPorch({
    id: 'porch-four-sided',
    deckDrop: DECK_DROP_MM,
    plateHeight: PLATE_HEIGHT_MM,
    roof: { pitch: ROOF_PITCH, overhang: ROOF_OVERHANG_MM },
    edges: [
      edge('south', [-2000, -2000]),
      edge('east', [12000, -2000]),
      edge('north-east', [12000, 8000]),
      edge('gap-east', [5000, 8000]),
      edge('wall-north-east', [5000, 6000], true),
      edge('wall-east', [10000, 6000], true),
      edge('wall-south', [10000, 0], true),
      edge('wall-west', [0, 0], true),
      edge('wall-north-west', [0, 6000], true),
      edge('gap-west', [4000, 6000]),
      edge('north-west', [4000, 8000]),
      edge('west', [-2000, 8000]),
    ],
  })
  return { ...porch, ...overrides }
}

/**
 * The porch seen in a mirror along the north axis: x becomes -x, and the outline is listed
 * counterclockwise again. Edge ids and kinds stay, and the porch has no flights.
 */
export function mirroredPorch(porch: Porch): Porch {
  const reflected = porch.outline.map((edge) => ({
    ...edge,
    start: { x: -edge.start.x, y: edge.start.y },
  }))
  return { ...clockwiseForm({ ...porch, outline: reflected }), steps: [] }
}
