// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../model/factories'
import type { Project } from '../../model/types'
import {
  UPPER_FLOOR_ELEVATION_MM,
  joinedSamplePorch,
  mainRoof,
  sampleFloor,
  twoStory,
  wingRoof,
} from '../../roof/joined-roof-samples-test-support'
import { SvgPlanExporter } from './svg-plan-exporter'

const FLOOR_ABOVE_FILL = '#e4e8ec'
const WING_NODE_ID = 'roof:roof-wing'

function projectWith(floors: Pick<Project, 'floors'>): Project {
  return {
    ...createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
    ...floors,
  }
}

function porchHouse(): Pick<Project, 'floors'> {
  return {
    floors: [
      sampleFloor('ground', 0, { porches: [joinedSamplePorch()] }),
      sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [mainRoof()] }),
    ],
  }
}

function plan(floors: Pick<Project, 'floors'>, floorIds?: string[]): Document {
  const options = floorIds === undefined ? {} : { floorIds }
  const content = new SvgPlanExporter().export(projectWith(floors), options).content
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

function floorAboveFills(document: Document): Element[] {
  return [...document.querySelectorAll('[data-layer="elements-above-walls"] polygon')].filter(
    (element) => element.getAttribute('fill') === FLOOR_ABOVE_FILL,
  )
}

function linesOf(document: Document, nodeId: string): string[] {
  return [...document.querySelectorAll('polyline, line, path')]
    .filter((element) => element.getAttribute('data-node-id') === nodeId)
    .map(
      (element) => `${element.getAttribute('stroke')} ${element.getAttribute('stroke-dasharray')}`,
    )
    .sort()
}

function nodeIdsOf(elements: Element[]): string[] {
  return elements.map((element) => element.getAttribute('data-node-id') ?? '')
}

function threeStory(): Pick<Project, 'floors'> {
  return {
    floors: [
      sampleFloor('ground', 0, { roofs: [wingRoof()] }),
      sampleFloor('middle', UPPER_FLOOR_ELEVATION_MM),
      sampleFloor('top', 2 * UPPER_FLOOR_ELEVATION_MM, { roofs: [mainRoof()] }),
    ],
  }
}

describe('SvgPlanExporter drawing every floor in one picture', () => {
  it('draws a lower roof once, as on its own floor, when no floors are chosen', () => {
    const all = plan(twoStory())

    expect(nodeIdsOf(floorAboveFills(all))).not.toContain(WING_NODE_ID)
    expect(linesOf(all, WING_NODE_ID)).toEqual(linesOf(plan(twoStory(), ['ground']), WING_NODE_ID))
  })

  it('draws a lower porch roof once, as on its own floor, when no floors are chosen', () => {
    const lowerOnly = plan(porchHouse(), ['ground'])
    const all = plan(porchHouse())
    const porchNodes = nodeIdsOf([...all.querySelectorAll('[data-node-id]')]).filter((id) =>
      id.includes('porch'),
    )

    expect(porchNodes.length).toBeGreaterThan(0)
    for (const nodeId of new Set(porchNodes)) {
      expect(linesOf(all, nodeId)).toEqual(linesOf(lowerOnly, nodeId))
    }
    expect(nodeIdsOf(floorAboveFills(all)).filter((id) => id.includes('porch'))).toEqual([])
  })

  it('treats listing both floors the same as listing none', () => {
    expect(plan(twoStory(), ['ground', 'upper']).documentElement.outerHTML).toBe(
      plan(twoStory()).documentElement.outerHTML,
    )
  })

  it('still draws the lower roof as a floor-above fill when only the upper floor is exported', () => {
    expect(nodeIdsOf(floorAboveFills(plan(twoStory(), ['upper'])))).toContain(WING_NODE_ID)
  })

  it('skips the floor-above drawing of a roof only when its own floor is also drawn', () => {
    const groundAndTop = plan(threeStory(), ['ground', 'top'])

    expect(nodeIdsOf(floorAboveFills(groundAndTop))).not.toContain(WING_NODE_ID)
    expect(linesOf(groundAndTop, WING_NODE_ID)).toEqual(
      linesOf(plan(threeStory(), ['ground']), WING_NODE_ID),
    )
    expect(nodeIdsOf(floorAboveFills(plan(threeStory(), ['middle', 'top'])))).toContain(
      WING_NODE_ID,
    )
  })
})
