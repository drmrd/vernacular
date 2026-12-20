import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Point, Project, Wall } from '../model/types'
import { porchAreaInsideTheHouse, porchHandleChangeRefusal } from './porch-house-overlap'
import { storyWalls, wall } from './porch-story-test-support'
import { startingPorch } from './starting-porch'

const FLOOR_ID = 'ground'
const FRONT_FACE_MM = -100

/** The invented L-shaped story: the 8000 by 6000 mm rectangle without its north-east quarter. */
function lShapedWalls(): Wall[] {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: 8000, y: 0 },
    { x: 8000, y: 3000 },
    { x: 4000, y: 3000 },
    { x: 4000, y: 6000 },
    { x: 0, y: 6000 },
  ]
  return corners.map((corner, index) =>
    wall(`wall-${index}`, corner, corners[(index + 1) % corners.length] as Point),
  )
}

function projectOver(walls: Wall[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID, walls })]
  return project
}

function porchOn(project: Project, corners: Point[]): Porch {
  return startingPorch({
    id: 'porch',
    corners,
    walls: project.floors[0]!.walls,
    period: 'victorian',
  })
}

/** The corners of an axis-aligned rectangle, south-west corner first. */
function rectangle([west, east]: readonly [number, number], south: number, north: number): Point[] {
  return [
    { x: west, y: south },
    { x: east, y: south },
    { x: east, y: north },
    { x: west, y: north },
  ]
}

describe('porchAreaInsideTheHouse', () => {
  const project = projectOver(storyWalls())

  it('is nothing for a porch that only touches the wall face', () => {
    const touching = porchOn(project, rectangle([1000, 7000], -2500, FRONT_FACE_MM))

    expect(porchAreaInsideTheHouse(project, FLOOR_ID, touching)).toBe(0)
  })

  it('is the area of the part of the porch that is inside a room', () => {
    const reaching = porchOn(project, rectangle([1000, 7000], -2500, 500))

    expect(porchAreaInsideTheHouse(project, FLOOR_ID, reaching)).toBe(6000 * 600)
  })

  it('is the porch area in the notch corner of an L-shaped house, from both arms', () => {
    const lShaped = projectOver(lShapedWalls())
    const intoBothArms = porchOn(lShaped, rectangle([3500, 7000], 2500, 5000))

    expect(porchAreaInsideTheHouse(lShaped, FLOOR_ID, intoBothArms)).toBe(
      2900 * 600 + 600 * 1900 + 600 * 600,
    )
  })

  it('is nothing for a floor the project lacks', () => {
    const reaching = porchOn(project, rectangle([1000, 7000], -2500, 500))

    expect(porchAreaInsideTheHouse(project, 'no-such-floor', reaching)).toBe(0)
  })
})

describe('porchHandleChangeRefusal for a porch against the front wall', () => {
  const project = projectOver(storyWalls())
  const before = porchOn(project, rectangle([1000, 7000], -2500, FRONT_FACE_MM))

  it('refuses an attached edge moved 600 mm into the house', () => {
    const after = porchOn(project, rectangle([1000, 7000], -2500, 500))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBe('inside-the-house')
  })

  it('refuses a corner moved 600 mm into the house', () => {
    const after = porchOn(project, rectangle([1000, 7600], -2500, 500))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBe('inside-the-house')
  })

  it('accepts an edge moved away from the house', () => {
    const after = porchOn(project, rectangle([1000, 7000], -2500, -300))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBeUndefined()
  })

  it('accepts a side moved out, which leaves the porch against the wall face', () => {
    const after = porchOn(project, rectangle([1000, 7000], -3100, FRONT_FACE_MM))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBeUndefined()
  })
})

describe('porchHandleChangeRefusal for a porch in the inside corner of an L-shaped house', () => {
  const project = projectOver(lShapedWalls())
  const before = porchOn(project, rectangle([4100, 7000], 3100, 5000))

  it('refuses the side on the wing moved into the wing', () => {
    const after = porchOn(project, rectangle([3500, 7000], 3100, 5000))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBe('inside-the-house')
  })

  it('refuses the side on the arm moved into the arm', () => {
    const after = porchOn(project, rectangle([4100, 7000], 2500, 5000))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBe('inside-the-house')
  })

  it('refuses the corner moved into both arms', () => {
    const after = porchOn(project, rectangle([3500, 7000], 2500, 5000))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBe('inside-the-house')
  })

  it('accepts the side on the wing moved away from the wing', () => {
    const after = porchOn(project, rectangle([4600, 7000], 3100, 5000))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBeUndefined()
  })
})

describe('porchHandleChangeRefusal for a porch that already stands 600 mm inside the house', () => {
  const project = projectOver(storyWalls())
  const before = porchOn(project, rectangle([1000, 7000], -2500, 500))

  it('refuses a change that makes the overlap larger', () => {
    const after = porchOn(project, rectangle([1000, 7000], -2500, 800))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBe('inside-the-house')
  })

  it('accepts a change that makes the overlap smaller', () => {
    const after = porchOn(project, rectangle([1000, 7000], -2500, 300))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBeUndefined()
  })

  it('accepts a change that leaves the overlap as it is', () => {
    const after = porchOn(project, rectangle([1000, 7000], -3100, 500))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBeUndefined()
  })

  it('accepts a change that takes the porch out of the house', () => {
    const after = porchOn(project, rectangle([1000, 7000], -2500, FRONT_FACE_MM))

    expect(porchHandleChangeRefusal(project, FLOOR_ID, before, after)).toBeUndefined()
  })
})
