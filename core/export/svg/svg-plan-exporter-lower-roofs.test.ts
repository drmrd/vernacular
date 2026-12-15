// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../model/factories'
import type { Project } from '../../model/types'
import { twoStory } from '../../roof/joined-roof-samples-test-support'
import { SvgPlanExporter, type SvgPlanExportOptions } from './svg-plan-exporter'

const WING_NODE_ID = 'roof:roof-wing'

function upperPlan(options: SvgPlanExportOptions = {}): Document {
  const project: Project = {
    ...createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
    ...twoStory(),
  }
  const content = new SvgPlanExporter().export(project, { ...options, floorIds: ['upper'] }).content
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

function wingLinesOf(document: Document): Element[] {
  return [...document.querySelectorAll('polyline, line, path')].filter(
    (element) => element.getAttribute('data-node-id') === WING_NODE_ID,
  )
}

describe('SvgPlanExporter with a lower roof under the exported floor', () => {
  it('draws the lower roof lines solid', () => {
    const lines = wingLinesOf(upperPlan())

    expect(lines.length).toBeGreaterThan(0)
    expect(lines.some((line) => line.hasAttribute('stroke-dasharray'))).toBe(false)
  })

  it('leaves the lower roof lines out when the roof lines are turned off', () => {
    expect(wingLinesOf(upperPlan({ roofLines: false }))).toHaveLength(0)
  })
})
