import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID, type Point, type Porch } from '../../../core'
import { clockwiseForm } from '../../../core/porch/porch-samples-test-support'
import { porchHandleEditing } from './porch-handles'
import { projectWithPorches } from './porch-inspector-test-support'
import { frontPorch } from './porch-steps-test-support'

const QUARTER_TURN = Math.PI / 2
const HALF_TURN = Math.PI
const SAME_LINE_MM = 1

const BEARINGS: readonly [string, number][] = [
  ['north up', 0],
  ['north to the left of the plan', QUARTER_TURN],
  ['north down', HALF_TURN],
]
const WINDINGS: readonly [string, (porch: Porch) => Porch][] = [
  ['counterclockwise', (porch) => porch],
  ['clockwise', clockwiseForm],
]

function centerOf(porch: Porch): Point {
  const corners = porch.outline.map((edge) => edge.start)
  return {
    x: corners.reduce((sum, corner) => sum + corner.x, 0) / corners.length,
    y: corners.reduce((sum, corner) => sum + corner.y, 0) / corners.length,
  }
}

/** The name of the side that `amount` leans to, or none when it is within a millimeter of zero. */
function leaning(amount: number, positive: string, negative: string): string {
  if (Math.abs(amount) < SAME_LINE_MM) return ''
  return amount > 0 ? positive : negative
}

/** "Northeast corner" or "South edge", worked out from where the point lies, hyphens left out. */
function expectedName(point: Point, center: Point, northBearing: number): string {
  const offset = { x: point.x - center.x, y: point.y - center.y }
  const north = offset.x * -Math.sin(northBearing) + offset.y * Math.cos(northBearing)
  const east = offset.x * Math.cos(northBearing) + offset.y * Math.sin(northBearing)
  const northSouth = leaning(north, 'north', 'south')
  const eastWest = leaning(east, 'east', 'west')
  const side = `${northSouth}${eastWest}`
  const kind = northSouth !== '' && eastWest !== '' ? 'corner' : 'edge'
  return `${side.charAt(0).toUpperCase()}${side.slice(1)} ${kind}`
}

describe('the handle labels of a selected porch', () => {
  for (const [bearingName, northBearing] of BEARINGS) {
    for (const [windingName, stored] of WINDINGS) {
      it(`name the compass side of each handle, with ${bearingName} and the outline stored ${windingName}`, () => {
        const porch = stored(frontPorch())
        const project = projectWithPorches([porch], { northBearing })

        const handles = porchHandleEditing.handlesOf(project, { kind: PORCH_KIND_ID, id: porch.id })

        expect(handles).toHaveLength(8)
        for (const handle of handles) {
          expect(handle.label.replace('-', '')).toBe(
            expectedName(handle.point, centerOf(porch), northBearing),
          )
        }
        expect(new Set(handles.map((handle) => handle.label)).size).toBe(8)
      })
    }
  }
})
