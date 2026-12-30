// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, houseWalls } from '../../bay/bay-house-test-support'
import { sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { createWall } from '../../model/factories'
import type { Point, Wall } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'
import { bareOf, inkedOf, withPlanOrigin } from './wall-ink-test-support'

const BOX_AT = (id: string, position: number): Bay =>
  sampleBoxBay({ id, side: 'negative', position, depth: 900 })

function exportedPlan(bays: readonly Bay[], extraWalls: readonly Wall[] = []): Document {
  const floor = houseFloor(bays, { walls: [...houseWalls(), ...extraWalls] })
  const project = withPlanOrigin(houseProject(floor))
  const { content } = new SvgPlanExporter().export(project)
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

/** The points at each `y` on the line x = `lineX`. */
function onLine(lineX: number, ...ys: number[]): Point[] {
  return ys.map((y) => ({ x: lineX, y }))
}

describe('SVG export of two box bays that touch, 900 deep, at 2900 and 4700 on the south wall', () => {
  // They touch along x = 3800. The side is 900 long and the window of the west bay stands from 150
  // to 750 along it, so the stretch from y = -750 to y = -150 is open and 150 of side is left at
  // each end.
  const plan = () => exportedPlan([BOX_AT('west', 2900), BOX_AT('east', 4700)])

  it('puts no ink of the later bay over the window of the earlier bay', () => {
    expect(inkedOf(plan(), onLine(3800, -450, -200, -700))).toEqual([])
  })

  it('still inks the side of the later bay up to the jambs of that window', () => {
    expect(bareOf(plan(), onLine(3800, -75, -825))).toEqual([])
  })
})

describe('SVG export of a box bay, 900 deep, with a drawn wall along its west side', () => {
  // The bay is 1800 wide at 4000, so its west side stands on x = 3100.
  const wing = createWall({ x: 3100, y: 0 }, { x: 3100, y: -900 }, { id: 'wing', thickness: 100 })
  const plan = () => exportedPlan([BOX_AT('bay-1', 4000)], [wing])

  it('puts no ink over the window in that side, from either wall', () => {
    expect(inkedOf(plan(), onLine(3100, -450))).toEqual([])
    expect(bareOf(plan(), onLine(3100, -75, -825))).toEqual([])
  })
})
