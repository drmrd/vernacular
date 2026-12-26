// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { Point } from '../../model/types'
import { floorWithWalls, GROUND, projectOf, wallsAround } from '../../scene/room-cut-test-support'
import { SvgPlanExporter } from './svg-plan-exporter'

const L_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 1200 },
  { x: 1200, y: 1200 },
  { x: 1200, y: 6000 },
  { x: 0, y: 6000 },
]
const ANCHOR_IN_THE_LONG_ARM: Point = { x: 600, y: 3543 }

function numberAttribute(element: Element | null, name: string): number {
  return Number(element?.getAttribute(name) ?? Number.NaN)
}

describe('the SVG label of an L-shaped room', () => {
  it('is written inside the long arm, not in the notch', () => {
    const walls = wallsAround('ell', L_OUTLINE)
    const project = projectOf([floorWithWalls(GROUND, 0, walls)])

    const { content } = new SvgPlanExporter().export(project)

    const document = new DOMParser().parseFromString(content, 'image/svg+xml')
    // The first wall starts at the plan origin; the SVG y axis points down.
    const originWall = document.querySelector('line[data-node-id="wall:ell-0"]')
    const [label, ...others] = document.querySelectorAll('[data-layer="room-labels"] text')
    expect(others).toEqual([])
    expect(numberAttribute(label ?? null, 'x')).toBeCloseTo(
      numberAttribute(originWall, 'x1') + ANCHOR_IN_THE_LONG_ARM.x,
    )
    expect(numberAttribute(label ?? null, 'y')).toBeCloseTo(
      numberAttribute(originWall, 'y1') - ANCHOR_IN_THE_LONG_ARM.y,
    )
  })
})
