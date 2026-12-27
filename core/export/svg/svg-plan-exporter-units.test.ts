// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { createDimension, createEmptyProject, createFloor } from '../../model/factories'
import type { Project } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'

/** Endpoints of the lone horizontal dimension; 4000mm formats unlike feet-and-inches. */
const DIMENSION_START = { x: 0, y: 0 }
const DIMENSION_END = { x: 4000, y: 0 }
const DIMENSION_OFFSET = 300

/**
 * Build a deterministic project with one floor and a single horizontal dimension,
 * declared in the given units. The geometry is fixed across systems so the only
 * thing the exporter can observe between an imperial and a metric build is
 * `project.meta.units`.
 */
function dimensionProjectInUnits(units: Project['meta']['units']): Project {
  const dimension = createDimension({
    start: DIMENSION_START,
    end: DIMENSION_END,
    offset: DIMENSION_OFFSET,
    id: 'dimension-a',
  })
  const floor = createFloor('Ground Floor', { id: 'floor-a' })
  return {
    ...createEmptyProject({ name: 'House', units, period: 'victorian', appVersion: '0.1.0' }),
    floors: [{ ...floor, dimensions: [dimension] }],
  }
}

/** The text content of every `<text>` node in an exported plan. */
function exportedLabels(project: Project): (string | null)[] {
  const content = new SvgPlanExporter().export(project).content
  const document = new DOMParser().parseFromString(content, 'image/svg+xml')
  return [...document.querySelectorAll('text')].map((text) => text.textContent)
}

describe('SvgPlanExporter labeling in project units', () => {
  it("labels the dimension length in the project's units rather than always metric", () => {
    const project = dimensionProjectInUnits('imperial')

    const labels = exportedLabels(project)

    expect(labels).toContain(`13'1 1/2"`)
    expect(labels).not.toContain('4.00 m')
  })
})
