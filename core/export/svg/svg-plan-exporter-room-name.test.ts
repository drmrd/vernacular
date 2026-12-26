// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES, formatArea } from '../../'
import { SvgPlanExporter } from './svg-plan-exporter'
import { createSingleRoomProject, soleDerivedRoom } from './svg-plan-exporter-test-fixtures'

describe('SvgPlanExporter with a room whose stored name is empty', () => {
  it.each(['', '   '])('reads %j as no name and labels the room with its area alone', (name) => {
    const project = createSingleRoomProject({ name })
    const room = soleDerivedRoom(project)

    const result = new SvgPlanExporter().export(project)
    const document = new DOMParser().parseFromString(result.content, 'image/svg+xml')
    const labels = [...document.querySelectorAll('text, tspan')].map((node) => node.textContent)

    expect(room.name).toBeUndefined()
    expect(labels).toEqual([formatArea(room.area, DEFAULT_METRIC_PREFERENCES)])
  })
})
