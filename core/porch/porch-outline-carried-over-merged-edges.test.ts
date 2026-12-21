import { describe, expect, it } from 'vitest'
import { porchOutlineCarriedOver } from './porch-outline-carried-over'
import { edge, points } from './porch-outline-carried-over-test-support'

/** A rectangle 8000 by 2000 whose back edge, against the house at y = 0, is stored as two edges. */
const BACK_IN_TWO = [
  edge('south', [1000, -2000], 'gable'),
  edge('east', [9000, -2000], 'gable'),
  edge('back-east', [9000, 0], 'eave'),
  edge('back-west', [5000, 0], 'abutting'),
  edge('west', [1000, 0], 'gable'),
]
const RECTANGLE_CORNERS = points([1000, -2000], [9000, -2000], [9000, 0], [1000, 0])

describe('porchOutlineCarriedOver when an open edge and an attached edge become one edge', () => {
  it('takes the id of the first edge and the kind and roof edge kind of the attached one', () => {
    const carried = porchOutlineCarriedOver(BACK_IN_TWO, RECTANGLE_CORNERS)

    expect(carried).toEqual([
      edge('south', [1000, -2000], 'gable'),
      edge('east', [9000, -2000], 'gable'),
      edge('back-east', [9000, 0], 'abutting'),
      edge('west', [1000, 0], 'gable'),
    ])
  })

  it('does the same when the attached edge comes first', () => {
    const attachedFirst = [
      edge('south', [1000, -2000], 'gable'),
      edge('east', [9000, -2000], 'gable'),
      edge('back-east', [9000, 0], 'abutting'),
      edge('back-west', [5000, 0], 'eave'),
      edge('west', [1000, 0], 'gable'),
    ]

    expect(porchOutlineCarriedOver(attachedFirst, RECTANGLE_CORNERS)).toEqual([
      edge('south', [1000, -2000], 'gable'),
      edge('east', [9000, -2000], 'gable'),
      edge('back-east', [9000, 0], 'abutting'),
      edge('west', [1000, 0], 'gable'),
    ])
  })
})
