import { describe, expect, it } from 'vitest'
import { OPENING_NODE_PREFIX, ruleBreaksOf, type Floor, type Opening, type Point } from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'
import { masonryOpeningsProject } from './masonry-openings-harness-fixtures'
import { resolveHarnessCameraPose } from './scene-harness-camera-pose'

const FLOOR_IDS = ['ground', 'upper']
const WIDTH_MM = 6000
const DEPTH_MM = 4000
const WINDOW_GAP_MM = 60

function floorOf(floorId: string): Floor {
  const floor = masonryOpeningsProject().floors.find(({ id }) => id === floorId)
  if (!floor) throw new Error(`The house has no floor ${floorId}`)
  return floor
}

const allOpenings = () => masonryOpeningsProject().floors.flatMap((floor) => floor.openings)

const cornersOf = (floor: Floor): Point[] => floor.walls.flatMap(({ start, end }) => [start, end])

function extentOf(values: readonly number[]) {
  return { min: Math.min(...values), max: Math.max(...values) }
}

/** The front of the house is its side of lowest plan y. */
const frontYOf = (floor: Floor) => extentOf(cornersOf(floor).map(({ y }) => y)).min

/** The openings of the front wall of a story, in the order they stand along it. */
function frontOpeningsOf(floorId: string): Opening[] {
  const floor = floorOf(floorId)
  const frontY = frontYOf(floor)
  const front = floor.walls.find(({ start, end }) => start.y === frontY && end.y === frontY)
  return floor.openings
    .filter(({ hostWallId }) => hostWallId === front?.id)
    .sort((first, second) => first.position - second.position)
}

const typesOf = (openings: readonly Opening[]) => openings.map(({ type }) => type).sort()

describe('the house in brick below and clapboard above', () => {
  it('has a ground story and an upper story that stands on it', () => {
    const [ground, upper] = masonryOpeningsProject().floors

    expect(masonryOpeningsProject().floors.map(({ id }) => id)).toEqual(FLOOR_IDS)
    expect(upper!.elevation).toBeGreaterThanOrEqual(
      ground!.elevation + ground!.defaultCeilingHeight,
    )
  })

  it.each(FLOOR_IDS)('closes the %s story with four walls 6000 by 4000 mm', (floorId) => {
    const floor = floorOf(floorId)
    const corners = cornersOf(floor)
    const x = extentOf(corners.map((corner) => corner.x))
    const y = extentOf(corners.map((corner) => corner.y))
    const lengths = floor.walls.map(({ start, end }) =>
      Math.hypot(end.x - start.x, end.y - start.y),
    )
    const timesUsed = new Map<string, number>()
    for (const corner of corners) {
      const key = `${corner.x},${corner.y}`
      timesUsed.set(key, (timesUsed.get(key) ?? 0) + 1)
    }

    expect([x.max - x.min, y.max - y.min]).toEqual([WIDTH_MM, DEPTH_MM])
    expect(lengths.sort((a, b) => a - b)).toEqual([DEPTH_MM, DEPTH_MM, WIDTH_MM, WIDTH_MM])
    expect([...timesUsed.values()]).toEqual([2, 2, 2, 2])
  })

  it('has a door and one hung window in the front of the ground story', () => {
    expect(typesOf(frontOpeningsOf('ground'))).toEqual(['double-hung-window', 'single-swing-door'])
  })

  it('has two hung windows and an arched one in the front of the upper story', () => {
    expect(typesOf(frontOpeningsOf('upper'))).toEqual([
      'arched-window',
      'double-hung-window',
      'double-hung-window',
    ])
  })

  it('stands the two hung windows of the upper story 60 mm apart', () => {
    const [first, second] = frontOpeningsOf('upper').filter(
      ({ type }) => type === 'double-hung-window',
    )
    const between = second!.position - first!.position - (first!.width + second!.width) / 2

    expect(between).toBeCloseTo(WINDOW_GAP_MM)
  })

  it('stores nothing on any sill or lintel', () => {
    const stored = allOpenings().filter((opening) => 'sill' in opening || 'lintel' in opening)

    expect(allOpenings()).not.toHaveLength(0)
    expect(stored).toEqual([])
  })

  it('stores nothing that breaks a rule', () => {
    expect(ruleBreaksOf(masonryOpeningsProject())).toEqual([])
  })
})

describe('the masonry-openings scene of the harness', () => {
  it('draws the openings of the house, with the plan geometry of both stories', () => {
    const scene = HARNESS_FIXTURES['masonry-openings']
    const openingIds = allOpenings().map(({ id }) => `${OPENING_NODE_PREFIX}${id}`)

    expect(scene.openings.map(({ id }) => id).sort()).toEqual(openingIds.sort())
    expect(scene.planGeometry?.map(({ floorId }) => floorId)).toEqual(FLOOR_IDS)
  })

  it('is seen from in front of the house, looking back at its front', () => {
    const ground = floorOf('ground')
    const x = extentOf(cornersOf(ground).map((corner) => corner.x))

    const pose = resolveHarnessCameraPose('masonry-openings')

    expect(pose).toBeDefined()
    // World z is the negative of plan y.
    expect(pose!.position.z).toBeGreaterThan(-frontYOf(ground))
    expect(pose!.target.z).toBeLessThan(pose!.position.z)
    expect(pose!.target.x).toBeGreaterThan(x.min)
    expect(pose!.target.x).toBeLessThan(x.max)
  })
})
