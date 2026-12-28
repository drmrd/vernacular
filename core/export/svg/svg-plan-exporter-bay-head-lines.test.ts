// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../../bay/bay-house-test-support'
import type { Project } from '../../model/types'
import { joinedSamplePorch, mainRoof } from '../../roof/joined-roof-samples-test-support'
import { SvgPlanExporter } from './svg-plan-exporter'
import { wallBoxOf } from './wall-ink-test-support'

const HEAD_HEIGHT_MM = 2200

function houseWith(bays: ReturnType<typeof southBay>[]): Project {
  return houseProject(houseFloor(bays, { roofs: [mainRoof()], porches: [joinedSamplePorch()] }))
}

function plan(project: Project, roofLines: boolean): Document {
  const content = new SvgPlanExporter().export(project, { roofLines }).content
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

function drawnBy(document: Document, prefix: string): Element[] {
  return [...document.querySelectorAll('[data-node-id]')].filter((element) =>
    (element.getAttribute('data-node-id') ?? '').startsWith(prefix),
  )
}

describe('SvgPlanExporter with the roof lines left out, for a house with a bay', () => {
  const withBay = houseWith([southBay({ headHeight: HEAD_HEIGHT_MM })])

  it('keeps the dashed head lines of the bay, one along each face of its host wall', () => {
    const headLines = drawnBy(plan(withBay, false), 'bay:').filter(
      (element) => element.tagName === 'polyline' && element.hasAttribute('stroke-dasharray'),
    )

    expect(headLines).toHaveLength(2)
  })

  it('draws the head lines as it does with the roof lines on, relative to the walls of the page', () => {
    const relativeHeadLines = (document: Document): number[][] => {
      const walls = wallBoxOf(document)
      const origin = [walls.minX, walls.minY]
      expect(origin.every(Number.isFinite)).toBe(true)
      return drawnBy(document, 'bay:').map((element) =>
        (element.getAttribute('points') ?? '')
          .split(/[ ,]/)
          .map((value, index) => Number(value) - (origin[index % 2] ?? 0)),
      )
    }

    const withRoofLines = relativeHeadLines(plan(withBay, true))

    expect(withRoofLines).toHaveLength(2)
    expect(relativeHeadLines(plan(withBay, false))).toEqual(withRoofLines)
  })

  it('still draws no roof line and no porch roof line', () => {
    const document = plan(withBay, false)
    const withoutBay = plan(houseWith([]), false)

    expect(drawnBy(document, 'roof:')).toEqual([])
    expect(drawnBy(document, 'porch:').map((element) => element.outerHTML)).toEqual(
      drawnBy(withoutBay, 'porch:').map((element) => element.outerHTML),
    )
  })
})
