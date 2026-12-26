import { describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES, deriveSceneGraph, formatArea, polygonCentroid } from '../../'
import type { Point, Project } from '../../model/types'
import { roomLabelAnchor } from '../../scene/room-label-anchor'
import { WIDE_ROOM, WIDE_ROOM_CENTER } from '../../scene/room-cut-test-support'
import { SvgPlanExporter } from './svg-plan-exporter'
import { createSingleRoomProject } from './svg-plan-exporter-test-fixtures'
import {
  MARGIN_MM,
  centerStackProject,
  coveredRoomProject,
  dividedRoomProject,
  groundRoomAt,
  pathDataOf,
  ringsOfPathData,
  roomProjectWith,
  voidAndStackProject,
} from './svg-room-cut-test-support'

const PROBE: Point = { x: 500, y: 500 }
/** Half of the default wall thickness, which the frame holds outside each wall line. */
const HALF_WALL_MM = 57

describe('the SVG export of a room that no stack cuts', () => {
  it('is the same text as before rooms could be cut', () => {
    const expected =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4314 3314" width="4314" height="3314">' +
      '<g><g data-layer="rooms">' +
      '<polygon points="157,3157 4157,3157 4157,157 157,157" fill="#eef2f6" ' +
      'data-node-id="room:faces:wall-a:positive|wall-b:positive|wall-c:positive|wall-d:positive"/>' +
      '</g><g data-layer="walls">' +
      '<line x1="157" y1="3157" x2="4157" y2="3157" stroke="#222222" stroke-width="114" stroke-linecap="round" data-node-id="wall:wall-a"/>' +
      '<line x1="4157" y1="3157" x2="4157" y2="157" stroke="#222222" stroke-width="114" stroke-linecap="round" data-node-id="wall:wall-b"/>' +
      '<line x1="4157" y1="157" x2="157" y2="157" stroke="#222222" stroke-width="114" stroke-linecap="round" data-node-id="wall:wall-c"/>' +
      '<line x1="157" y1="157" x2="157" y2="3157" stroke="#222222" stroke-width="114" stroke-linecap="round" data-node-id="wall:wall-d"/>' +
      '</g><g data-layer="openings"></g><g data-layer="room-labels">' +
      '<text x="2157" y="1657" fill="#37414d" font-size="280" text-anchor="middle">11.2 m²</text>' +
      '</g><g data-layer="dimensions"></g></g></svg>'

    const { content } = new SvgPlanExporter().export(createSingleRoomProject())

    expect(content).toBe(expected)
  })
})

function exported(project: Project): string {
  return new SvgPlanExporter().export(project).content
}

/** The `<path>` or `<polygon>` of the rooms layer that carries the room id. */
function roomShapesOf(svg: string, roomId: string): string[] {
  return (svg.match(/<(?:path|polygon) [^>]*>/g) ?? []).filter((shape) =>
    shape.includes(`data-node-id="${roomId}"`),
  )
}

/** The `<text>` lines of the room-labels layer as their text and position. */
function labelsOf(svg: string): { text: string; position: Point }[] {
  const layer = /<g data-layer="room-labels">(.*?)<\/g>/.exec(svg)?.[1] ?? ''
  return [...layer.matchAll(/<text x="([^"]*)" y="([^"]*)"[^>]*>([^<]*)<\/text>/g)].map(
    ([, x, y, text]) => ({ text: text ?? '', position: { x: Number(x), y: Number(y) } }),
  )
}

describe('the SVG export of a room with a chimney stack in it', () => {
  const project = centerStackProject()
  const room = groundRoomAt(project, WIDE_ROOM_CENTER)
  const svg = exported(project)

  it('writes the room as one even-odd path with a subpath for the room and one for the stack', () => {
    const [shape, ...others] = roomShapesOf(svg, room.id)

    expect(others).toEqual([])
    expect(shape).toMatch(/^<path /)
    expect(shape).toContain('fill-rule="evenodd"')
    expect(ringsOfPathData(pathDataOf(shape ?? '') ?? '')).toHaveLength(2)
  })

  it('labels the room with the area that is left, at the label anchor', () => {
    const uncutArea = deriveSceneGraph(roomProjectWith(WIDE_ROOM, [])).rooms[0]!.area
    const anchor = roomLabelAnchor(room)
    const [label, ...others] = labelsOf(svg)

    expect(others).toEqual([])
    expect(label?.text).toBe(formatArea(room.area, DEFAULT_METRIC_PREFERENCES))
    expect(label?.text).not.toBe(formatArea(uncutArea, DEFAULT_METRIC_PREFERENCES))
    expect(anchor).not.toEqual(polygonCentroid(room.polygon))
    expect(label?.position).toEqual({
      x: anchor.x + HALF_WALL_MM + MARGIN_MM,
      y: WIDE_ROOM.depth - anchor.y + HALF_WALL_MM + MARGIN_MM,
    })
  })
})

describe('the SVG export of a room that a stack divides in two', () => {
  const project = dividedRoomProject()
  const room = groundRoomAt(project, PROBE)
  const svg = exported(project)

  it('writes the two pieces as two subpaths of one path', () => {
    const shapes = roomShapesOf(svg, room.id)

    expect(shapes).toHaveLength(1)
    expect(ringsOfPathData(pathDataOf(shapes[0] ?? '') ?? '')).toHaveLength(2)
  })
})

describe('the SVG export of a room with a void in it and a stack in the floor around it', () => {
  const project = voidAndStackProject()
  const room = groundRoomAt(project, PROBE)
  const svg = exported(project)

  it('leaves the void and the stack open in one path of three subpaths', () => {
    const shapes = roomShapesOf(svg, room.id)

    expect(shapes).toHaveLength(1)
    expect(shapes[0]).toContain('fill-rule="evenodd"')
    expect(ringsOfPathData(pathDataOf(shapes[0] ?? '') ?? '')).toHaveLength(3)
  })
})

describe('the SVG export of a room that a stack covers whole', () => {
  const project = coveredRoomProject()
  const room = groundRoomAt(project, PROBE)
  const svg = exported(project)

  it('writes no shape for the room and no path with empty data', () => {
    expect(room.cut?.plan).toEqual([])
    expect(roomShapesOf(svg, room.id)).toEqual([])
    expect(svg).not.toContain('d=""')
  })
})
