// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { Project } from '../../model/types'
import { FORBIDDEN_XML_CHARACTERS } from './svg-forbidden-characters-test-support'
import { SvgPlanExporter } from './svg-plan-exporter'
import {
  createSingleDimensionProject,
  createSingleRoomProject,
  createSingleWallProject,
} from './svg-plan-exporter-test-fixtures'
import { wallPathsOf } from './wall-ink-test-support'

const NAME_WITH_VERTICAL_TAB = 'Front\u000bParlor'

function exportOf(project: Project): Document {
  const { content } = new SvgPlanExporter().export(project)
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

/** A floor with one wall and one dimension, where `id` names the floor and `id` the dimension. */
function projectWithIds(floorId: string, dimensionId: string): Project {
  const project = createSingleWallProject()
  const dimensions = createSingleDimensionProject().floors.flatMap((floor) => floor.dimensions)
  const floors = project.floors.map((floor) => ({
    ...floor,
    id: floorId,
    dimensions: dimensions.map((dimension) => ({ ...dimension, id: dimensionId })),
  }))
  return { ...project, floors }
}

describe('a control character in a name in the SVG plan export', () => {
  it('leaves a document that opens, with a space in the room name', () => {
    const document = exportOf(createSingleRoomProject({ name: NAME_WITH_VERTICAL_TAB }))

    expect(document.querySelector('parsererror')).toBeNull()
    const texts = [...document.querySelectorAll('text')].map((element) => element.textContent)
    expect(texts).toContain('Front Parlor')
  })

  it('leaves a document that opens when a floor id and a dimension id hold every forbidden character', () => {
    const forbidden = FORBIDDEN_XML_CHARACTERS.join('')

    const document = exportOf(projectWithIds(`floor-${forbidden}-end`, `dim-${forbidden}-end`))

    expect(document.querySelector('parsererror')).toBeNull()
    const spaces = ' '.repeat(FORBIDDEN_XML_CHARACTERS.length)
    const floorIds = wallPathsOf(document).map((path) => path.getAttribute('data-floor-id'))
    expect(floorIds).toEqual([`floor-${spaces}-end`])
    const dimension = document.querySelector('[data-node-id^="dimension:"]')
    expect(dimension?.getAttribute('data-node-id')).toBe(`dimension:dim-${spaces}-end`)
  })

  it('does not change the name that the room record holds', () => {
    const project = createSingleRoomProject({ name: NAME_WITH_VERTICAL_TAB })

    new SvgPlanExporter().export(project)

    expect(project.roomRecords?.map((record) => record.name)).toEqual([NAME_WITH_VERTICAL_TAB])
  })
})
