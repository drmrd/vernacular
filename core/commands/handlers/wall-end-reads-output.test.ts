import { describe, expect, it } from 'vitest'
import { buildClipboardSnapshot, instantiateClipboard } from '../../clipboard/clipboard'
import { BUILTIN_ELEMENT_KINDS } from '../../elements/builtin-kinds'
import type { ElementRef } from '../../elements/element-ref'
import { rotatePoint } from '../../geometry/point'
import { createDimension, createEmptyProject, createFloor, createWall } from '../../model/factories'
import type { Floor, Point, Project, Wall } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { translateElements } from './element-commands'
import { registerAllProjectCommands } from './register-all-project-commands'
import { rotateEntities, selectionCenter } from './transform-commands'

const SELECTED = ['slope', 'cross', 'nil']
const SELECTED_WALLS: readonly ElementRef[] = SELECTED.map((id) => ({ kind: 'wall', id }))
const SHIFT = { x: -250.5, y: 125.25 }

function point(x: number, y: number): Point {
  return { x, y }
}

function wallBetween(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: 250 })
}

/** Two sloped walls that run in different directions, and a wall of no length, all off the origin. */
function slopedWalls(): Wall[] {
  return [
    wallBetween('slope', point(7000, 10000), point(1000, 2000)),
    wallBetween('cross', point(-500, 6000), point(2500, 3000)),
    wallBetween('nil', point(9000, 12000), point(9000, 12000)),
  ]
}

function slopedFloor(): Floor {
  const dimension = createDimension({ id: 'span', start: point(0, -4000), end: point(100, 500) })
  return {
    ...createFloor('Ground', { id: 'ground', walls: slopedWalls() }),
    dimensions: [dimension],
  }
}

function wallsAfter(command: ProjectCommand): Wall[] | undefined {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [slopedFloor()]
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerAllProjectCommands(registry, BUILTIN_ELEMENT_KINDS)
  new Dispatcher(project, registry).dispatch(command)
  return project.floors[0]?.walls
}

function withEnds(wall: Wall, move: (end: Point) => Point): Wall {
  return { ...wall, start: move(wall.start), end: move(wall.end) }
}

function shifted({ x, y }: Point): Point {
  return point(x + SHIFT.x, y + SHIFT.y)
}

describe('moving and copying walls on a sloped plan', () => {
  it('translates both ends of each selected wall and keeps the rest of the wall', () => {
    const walls = wallsAfter(translateElements(SELECTED_WALLS, SHIFT))

    expect(walls).toStrictEqual(slopedWalls().map((wall) => withEnds(wall, shifted)))
  })

  it('turns both ends of each selected wall about a pivot and keeps the rest of the wall', () => {
    const pivot = point(1500, -750)
    const radians = 0.7

    const walls = wallsAfter(rotateEntities('ground', SELECTED, pivot, radians))

    expect(walls).toStrictEqual(
      slopedWalls().map((wall) => withEnds(wall, (end) => rotatePoint(end, pivot, radians))),
    )
  })

  it('pastes a copy of each wall with both ends offset and the rest of the wall kept', () => {
    let minted = 0
    const snapshot = buildClipboardSnapshot(slopedFloor(), SELECTED)

    const { walls } = instantiateClipboard(snapshot, SHIFT, () => `copy-${++minted}`)

    expect(walls).toStrictEqual(
      slopedWalls().map((wall, index) => ({
        ...withEnds(wall, shifted),
        id: `copy-${index + 1}`,
      })),
    )
  })

  it.each([
    { selected: ['slope'], center: point(4000, 6000) },
    { selected: ['cross'], center: point(1000, 4500) },
    { selected: ['nil'], center: point(9000, 12000) },
    { selected: SELECTED, center: point(4250, 7000) },
    { selected: ['cross', 'span'], center: point(1000, 1000) },
  ])('centers the selection $selected on the box of its ends', ({ selected, center }) => {
    expect(selectionCenter(slopedFloor(), selected)).toStrictEqual(center)
  })
})
