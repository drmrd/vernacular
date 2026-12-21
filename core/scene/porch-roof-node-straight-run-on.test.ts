import { beforeEach, describe, expect, it } from 'vitest'
import { between, hasLine, ofKind } from '../roof/joined-roof-lines-test-support'
import { mainRoof } from '../roof/joined-roof-samples-test-support'
import { straightPorch } from '../roof/porch-run-on-test-support'
import {
  expectAreaOf,
  expectPlaneEdges,
  planeAreaOf,
  roofOfPorchBeside,
} from './porch-roof-node-test-support'
import type { RoofSceneNode } from './roof-scene-node'

/**
 * A straight porch flush with both corners of a hip house, 10000 wide and 2000 deep, with a plate of
 * 2400 and a pitch of 0.25. Its hips run at 45 degrees from the outer corners of its eaves, which
 * stand 300 out from the outline, so a hip stands 2000 in from the end of the porch at the wall,
 * at 2400 + 0.25 * 2000 = 2900. The run-on takes the hips 800 further, to y = 800 and a height of
 * 2400 + 0.25 * 2800 = 3100, where the house slope 2700 + 0.5 * 800 is as high.
 */
describe('the roof node of a straight porch, flush with the corners of a hip house, that runs on', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfPorchBeside([mainRoof()], straightPorch(0, 10000))
  })

  it.each([
    ['at the west end', [2000, 0, 2900], [2800, 800, 3100]],
    ['at the east end', [8000, 0, 2900], [7200, 800, 3100]],
  ] as const)('carries the hip %s on to the house roof', (_where, from, to) => {
    expect(hasLine(ofKind(roof.lines, 'hip'), between([...from], [...to]))).toBe(true)
  })

  it('has no abutment line and its top where the hips meet the house roof', () => {
    expect(ofKind(roof.lines, 'abutment')).toStrictEqual([])
    expect(roof.top).toBeCloseTo(3100, 6)
  })

  /**
   * The south plane runs from its eave at y = -2300 to y = 800, 3100 deep. It is 10600 long at the
   * eave, -300 to 10300, and each hip takes 3100 off either end, so 4400 long at y = 800, from
   * x = 2800 to x = 7200: (10600 + 4400) / 2 * 3100 = 23,250,000.
   */
  it('covers the south plane out to the house roof', () => {
    expectPlaneEdges(roof, ['south', 'east', 'west'])
    expectAreaOf(planeAreaOf(roof, ['south']), 23_250_000)
  })
})
