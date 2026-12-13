import { describe, expect, it } from 'vitest'
import type { ElementRef } from '../../elements/element-ref'
import type { Point, Project } from '../../model/types'
import { translateElements } from './element-commands'
import { translateEntities } from './transform-commands'
import {
  elementDispatcher,
  elementDocument,
  expectCauseToMatch,
  ids,
} from './element-commands-test-support'

const DELTA: Point = { x: 250, y: -125 }

const EIGHT_KINDS: readonly ElementRef[] = [
  { kind: 'wall', id: ids.mainWall },
  { kind: 'dimension', id: ids.mainDimension },
  { kind: 'furniture', id: ids.furniture },
  { kind: 'stair', id: ids.mainStair },
  { kind: 'underlay', id: ids.mainUnderlay },
  { kind: 'chimney', id: ids.mainChimney },
  { kind: 'roof', id: ids.mainRoof },
  { kind: 'porch', id: ids.mainPorch },
]

function named<T extends { id: string }>(items: readonly T[] | undefined, id: string): T {
  const found = items?.find((item) => item.id === id)
  if (found === undefined) {
    throw new Error(`the document holds no element ${id}`)
  }
  return found
}

function onFloors<T extends { id: string }>(
  project: Project,
  pick: (floor: Project['floors'][number]) => readonly T[] | undefined,
  id: string,
): T {
  return named(
    project.floors.flatMap((floor) => pick(floor) ?? []),
    id,
  )
}

/** The plan points that place the element, read straight from the stored document. */
const POINTS_OF_KIND: Record<string, (project: Project, id: string) => Point[]> = {
  wall: (project, id) => {
    const wall = onFloors(project, (floor) => floor.walls, id)
    return [wall.start, wall.end]
  },
  dimension: (project, id) => {
    const dimension = onFloors(project, (floor) => floor.dimensions, id)
    return [dimension.start, dimension.end]
  },
  furniture: (project, id) => [onFloors(project, (floor) => floor.furniture, id).position],
  underlay: (project, id) => [onFloors(project, (floor) => floor.underlays, id).placement.offset],
  roof: (project, id) =>
    onFloors(project, (floor) => floor.roofs, id).outline.map((edge) => edge.start),
  porch: (project, id) =>
    onFloors(project, (floor) => floor.porches, id).outline.map((edge) => edge.start),
  stair: (project, id) => [named(project.stairs, id).position],
  chimney: (project, id) => [named(project.chimneys, id).position],
}

function pointsOf(project: Project, element: ElementRef): Point[] {
  const read = POINTS_OF_KIND[element.kind]
  if (read === undefined) {
    throw new Error(`no point reader for ${element.kind}`)
  }
  return read(project, element.id)
}

function moved(points: readonly Point[], delta: Point): Point[] {
  return points.map((point) => ({ x: point.x + delta.x, y: point.y + delta.y }))
}

function topLevelSlices(project: Project): Record<string, unknown> {
  return { ...project }
}

describe('the elements/translate command', () => {
  it('moves a wall, a dimension, a furniture piece, a stair, an underlay, a chimney stack, a roof, and a porch by the delta, and one undo restores the document', () => {
    const project = elementDocument()
    const before = structuredClone(project)
    const dispatcher = elementDispatcher(project)

    dispatcher.dispatch(translateElements(EIGHT_KINDS, DELTA))

    for (const element of EIGHT_KINDS) {
      expect(pointsOf(project, element), element.kind).toEqual(
        moved(pointsOf(before, element), DELTA),
      )
    }
    dispatcher.undo()
    expect(project).toEqual(before)
  })

  it('moves a wall and leaves its named opening as the same object', () => {
    const project = elementDocument()
    const opening = onFloors(project, (floor) => floor.openings, ids.sideOpening)
    const wallBefore = pointsOf(project, { kind: 'wall', id: ids.sideWall })

    elementDispatcher(project).dispatch(
      translateElements(
        [
          { kind: 'wall', id: ids.sideWall },
          { kind: 'opening', id: ids.sideOpening },
        ],
        DELTA,
      ),
    )

    expect(pointsOf(project, { kind: 'wall', id: ids.sideWall })).toEqual(moved(wallBefore, DELTA))
    expect(onFloors(project, (floor) => floor.openings, ids.sideOpening)).toBe(opening)
  })

  it('skips a room reference and moves the others', () => {
    const project = elementDocument()
    const { roomOverrides } = project
    const wallBefore = pointsOf(project, { kind: 'wall', id: ids.mainWall })

    elementDispatcher(project).dispatch(
      translateElements(
        [
          { kind: 'room', id: ids.roomKey },
          { kind: 'wall', id: ids.mainWall },
        ],
        DELTA,
      ),
    )

    expect(pointsOf(project, { kind: 'wall', id: ids.mainWall })).toEqual(moved(wallBefore, DELTA))
    expect(project.roomOverrides).toBe(roomOverrides)
  })

  it.each([
    ['a NaN x', { x: Number.NaN, y: 0 }],
    ['a NaN y', { x: 0, y: Number.NaN }],
    ['an infinite x', { x: Number.POSITIVE_INFINITY, y: 0 }],
    ['a negative infinite y', { x: 0, y: Number.NEGATIVE_INFINITY }],
  ])('throws for a delta with %s and leaves the document unchanged', (_name, delta) => {
    const project = elementDocument()
    const before = structuredClone(project)
    const command = translateElements(EIGHT_KINDS, delta)

    expectCauseToMatch(() => elementDispatcher(project).dispatch(command), /finite/)

    expect(project).toEqual(before)
  })

  it('changes no top-level slice for a zero delta', () => {
    const project = elementDocument()
    const slices = topLevelSlices(project)

    elementDispatcher(project).dispatch(translateElements(EIGHT_KINDS, { x: 0, y: 0 }))

    for (const [key, slice] of Object.entries(slices)) {
      expect(project[key as keyof Project]).toBe(slice)
    }
  })

  it('throws for a reference whose kind is not registered and leaves the document unchanged', () => {
    const project = elementDocument()
    const before = structuredClone(project)
    const command = translateElements(
      [
        { kind: 'wall', id: ids.mainWall },
        { kind: 'unregistered', id: 'x' },
      ],
      DELTA,
    )

    expectCauseToMatch(() => elementDispatcher(project).dispatch(command), /unregistered/)
    expect(project).toEqual(before)
  })

  it('throws for an unregistered kind even when the delta is zero and leaves the document unchanged', () => {
    const project = elementDocument()
    const before = structuredClone(project)
    const command = translateElements([{ kind: 'unregistered', id: 'x' }], { x: 0, y: 0 })

    expectCauseToMatch(() => elementDispatcher(project).dispatch(command), /unregistered/)

    expect(project).toEqual(before)
  })

  it('leaves the document that the floor command leaves for the walls and dimensions of one floor', () => {
    const viaElements = elementDocument()
    const viaFloor = elementDocument()

    elementDispatcher(viaElements).dispatch(
      translateElements(
        [
          { kind: 'wall', id: ids.mainWall },
          { kind: 'wall', id: ids.sideWall },
          { kind: 'dimension', id: ids.mainDimension },
        ],
        DELTA,
      ),
    )
    elementDispatcher(viaFloor).dispatch(
      translateEntities(ids.groundFloor, [ids.mainWall, ids.sideWall, ids.mainDimension], DELTA),
    )

    expect(pointsOf(viaElements, { kind: 'wall', id: ids.mainWall })).not.toEqual(
      pointsOf(elementDocument(), { kind: 'wall', id: ids.mainWall }),
    )
    expect(viaElements).toEqual(viaFloor)
  })
})
