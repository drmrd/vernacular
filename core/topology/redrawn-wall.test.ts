import { expect, it } from 'vitest'
import {
  addWall,
  BUILTIN_ELEMENT_KINDS,
  CommandRegistry,
  createEmptyProject,
  createFloor,
  Dispatcher,
  drawnWallNote,
  registerAllProjectCommands,
  uncoveredParts,
  type Project,
  type ProjectCommandMap,
  type WallPart,
} from '../index'
import { registerWallStretches } from './register-wall-stretches'

const coveredNote = 'This wall was already there.'

function emptyFloor() {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'ground' })]
  const registry = registerAllProjectCommands(
    new CommandRegistry<Project, ProjectCommandMap>(),
    BUILTIN_ELEMENT_KINDS,
  )
  const dispatcher = new Dispatcher(project, registry)
  return {
    draw: ({ start, end }: WallPart) => dispatcher.dispatch(addWall('ground', start, end)),
    walls: () => [...project.floors[0]!.walls],
  }
}

/** The point at a fraction of the wall's length along it and a distance to its left. */
function besideWall({ start, end }: WallPart, station: number, offset: number) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  return {
    x: start.x + dx * station - (dy / length) * offset,
    y: start.y + dy * station + (dx / length) * offset,
  }
}

it('adds nothing when a draw that was merged with a wall is drawn again', () => {
  const existing = {
    start: { x: -247.94873049983593, y: 546.3712120521675 },
    end: { x: -907.5763794947975, y: 2004.0722637111494 },
  }
  const overdraw = {
    start: besideWall(existing, 3.375, 0.00309),
    end: besideWall(existing, -0.0625, -0.00031),
  }
  const floor = emptyFloor()
  floor.draw(existing)
  floor.draw(overdraw)
  const walls = floor.walls()
  expect(walls).toHaveLength(3)

  expect.soft(uncoveredParts(walls, overdraw)).toEqual([])
  expect.soft(drawnWallNote(walls, overdraw)).toBe(coveredNote)
  floor.draw(overdraw)
  expect(floor.walls()).toEqual(walls)
})

it('adds nothing when a draw passes the end of a wall by less than the length tolerance', () => {
  const floor = emptyFloor()
  floor.draw({ start: { x: 0, y: 0 }, end: { x: 4000, y: 0 } })
  const walls = floor.walls()
  const { tolerance } = registerWallStretches(walls).coverage
  const overdraw = { start: { x: 0, y: 0 }, end: { x: 4000 + tolerance / 2, y: 0 } }

  expect.soft(uncoveredParts(walls, overdraw)).toEqual([])
  expect.soft(drawnWallNote(walls, overdraw)).toBe(coveredNote)
  floor.draw(overdraw)
  expect(floor.walls()).toEqual(walls)
})
