import { describe, expect, it } from 'vitest'
import { SvgPlanExporter } from './svg-plan-exporter'
import { createSingleRoomProject } from './svg-plan-exporter-test-fixtures'

describe('the SVG export of a room that no stack cuts', () => {
  it('is the same text as before rooms could be cut', () => {
    const expected =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4200 3200" width="4200" height="3200">' +
      '<g><g data-layer="rooms">' +
      '<polygon points="100,3100 4100,3100 4100,100 100,100" fill="#eef2f6" ' +
      'data-node-id="room:faces:wall-a:positive|wall-b:positive|wall-c:positive|wall-d:positive"/>' +
      '</g><g data-layer="walls">' +
      '<line x1="100" y1="3100" x2="4100" y2="3100" stroke="#222222" stroke-width="114" stroke-linecap="round" data-node-id="wall:wall-a"/>' +
      '<line x1="4100" y1="3100" x2="4100" y2="100" stroke="#222222" stroke-width="114" stroke-linecap="round" data-node-id="wall:wall-b"/>' +
      '<line x1="4100" y1="100" x2="100" y2="100" stroke="#222222" stroke-width="114" stroke-linecap="round" data-node-id="wall:wall-c"/>' +
      '<line x1="100" y1="100" x2="100" y2="3100" stroke="#222222" stroke-width="114" stroke-linecap="round" data-node-id="wall:wall-d"/>' +
      '</g><g data-layer="openings"></g><g data-layer="room-labels">' +
      '<text x="2100" y="1600" fill="#37414d" font-size="280" text-anchor="middle">11.2 m²</text>' +
      '</g><g data-layer="dimensions"></g></g></svg>'

    const { content } = new SvgPlanExporter().export(createSingleRoomProject())

    expect(content).toBe(expected)
  })
})
