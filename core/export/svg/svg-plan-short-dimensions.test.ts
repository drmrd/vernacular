// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { DIMENSION_NODE_PREFIX } from '../../'
import { createDimension, createEmptyProject, createFloor } from '../../model/factories'
import type { Project } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'

const DIMENSION_ID = 'measured'

/** A floor that holds one dimension of this length and nothing else. */
function projectWithDimension(length: number, units: Project['meta']['units']): Project {
  const dimension = createDimension({
    id: DIMENSION_ID,
    start: { x: 0, y: 0 },
    end: { x: length, y: 0 },
    offset: 300,
  })
  const floor = createFloor('Ground Floor', { id: 'floor-a' })
  return {
    ...createEmptyProject({ name: 'House', units, period: 'victorian', appVersion: '0.1.0' }),
    floors: [{ ...floor, dimensions: [dimension] }],
  }
}

/** The text that the exported plan writes on a dimension of this length. */
function exportedDimensionText(length: number, units: Project['meta']['units']): string | null {
  const { content } = new SvgPlanExporter().export(projectWithDimension(length, units))
  const document = new DOMParser().parseFromString(content, 'image/svg+xml')
  const selector = `[data-node-id="${DIMENSION_NODE_PREFIX}${DIMENSION_ID}"] text`
  return document.querySelector(selector)?.textContent ?? null
}

describe('the text of a dimension in an SVG plan export', () => {
  it.each([
    [4, '4 mm'],
    [85, '85 mm'],
    [114, '11.4 cm'],
    [900, '90.0 cm'],
    [1000, '1.00 m'],
    [4250, '4.25 m'],
  ])('reads a metric length of %d mm as "%s"', (length, text) => {
    expect(exportedDimensionText(length, 'metric')).toBe(text)
  })

  it.each([
    [114, '4 1/2"'],
    [2032, `6'8"`],
  ])('reads an imperial length of %d mm as %s', (length, text) => {
    expect(exportedDimensionText(length, 'imperial')).toBe(text)
  })
})
