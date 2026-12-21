import { describe, expect, it } from 'vitest'
import { porchResized } from '../porch/porch-handles'
import {
  SAMPLE_SUPPORTS,
  exampleBuildingWalls,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { acceptedPorch } from '../porch/porch-rules'
import { withResizedEdgesMarked } from './porch-edit'

const OFF_THE_WALL_MM = -500

describe('a resize that pulls the wall side of a porch off the house wall', () => {
  it('is given by the porch rules before and after its edges are marked open', () => {
    const porch = wrapAroundPorch({ supports: SAMPLE_SUPPORTS })
    expect(porch.outline.find((edge) => edge.id === 'south-wall')?.kind).toBe('attached')

    const resized = porchResized(
      porch,
      { kind: 'edge', edgeId: 'south-wall' },
      { x: 5000, y: OFF_THE_WALL_MM },
    )
    const marked = withResizedEdgesMarked(porch, resized ?? [], exampleBuildingWalls())

    expect(resized).toBeDefined()
    expect(marked.find((edge) => edge.id === 'south-wall')?.kind).toBe('open')
    expect(acceptedPorch({ ...porch, outline: marked, steps: [] })).toBeDefined()
  })
})
