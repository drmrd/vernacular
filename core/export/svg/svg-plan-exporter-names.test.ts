// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { Project } from '../../model/types'
import { FORBIDDEN_XML_CHARACTERS } from './svg-forbidden-characters-test-support'
import { SvgPlanExporter } from './svg-plan-exporter'
import { createSingleRoomProject, createSingleWallProject } from './svg-plan-exporter-test-fixtures'

const NAME_WITH_VERTICAL_TAB = 'Front\u000bParlor'

function exportOf(project: Project): Document {
  const { content } = new SvgPlanExporter().export(project)
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

/** One wall whose id is `id`. */
function projectWithWallId(id: string): Project {
  const project = createSingleWallProject()
  const floors = project.floors.map((floor) => ({
    ...floor,
    walls: floor.walls.map((wall) => ({ ...wall, id })),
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

  it('leaves a document that opens when a wall id holds every forbidden character', () => {
    const id = `wall-${FORBIDDEN_XML_CHARACTERS.join('')}-end`

    const document = exportOf(projectWithWallId(id))

    expect(document.querySelector('parsererror')).toBeNull()
    const wall = document.querySelector('line[data-node-id^="wall:"]')
    const spaces = ' '.repeat(FORBIDDEN_XML_CHARACTERS.length)
    expect(wall?.getAttribute('data-node-id')).toBe(`wall:wall-${spaces}-end`)
  })

  it('does not change the name that the room record holds', () => {
    const project = createSingleRoomProject({ name: NAME_WITH_VERTICAL_TAB })

    new SvgPlanExporter().export(project)

    expect(project.roomRecords?.map((record) => record.name)).toEqual([NAME_WITH_VERTICAL_TAB])
  })
})
