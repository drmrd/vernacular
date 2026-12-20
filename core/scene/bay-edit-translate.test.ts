import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import { createOpening } from '../model/factories'
import type { Floor, Point, Project } from '../model/types'
import { bayEdit } from './bay-edit'

// The south wall is 8000 long and 150 thick, so a bay keeps 150 from each end of it: the sample
// bay, 2400 wide, can stand with its middle from 150 + 1200 = 1350 to 7850 - 1200 = 6650.
const SAMPLE_POSITION = 4000
const FAR_RIGHT = 9000
const FAR_LEFT = -9000

function projectOf(bays: readonly Bay[], changes: Partial<Floor> = {}): Project {
  return houseProject(houseFloor(bays, changes))
}

function translated(project: Project, delta: Point, ...ids: string[]): Project {
  const result = bayEdit.translate?.(project, ids.length === 0 ? ['bay-1'] : ids, delta)
  if (result === undefined) throw new Error('bayEdit has no translate')
  return result
}

function positionAfter(project: Project, delta: Point, id = 'bay-1'): number | undefined {
  const moved = translated(project, delta, id)
  return moved.floors[0]?.bays?.find((bay) => bay.id === id)?.position
}

function door(id: string, position: number, width: number) {
  return createOpening({ id, type: 'door', hostWallId: 'south', position, width })
}

describe('translating a bay as an element', () => {
  it('slides it along its host wall by the part of the move that runs along the wall', () => {
    const bay = southBay()

    const moved = translated(projectOf([bay]), { x: 1000, y: 3000 })

    expect(moved.floors[0]?.bays).toEqual([{ ...bay, position: SAMPLE_POSITION + 1000 }])
  })

  it('measures along the wall from its start, so a wall drawn the other way reverses the move', () => {
    const walls = houseWalls().map((wall) =>
      wall.id === 'south' ? houseWall('south', wall.end, wall.start) : wall,
    )

    expect(positionAfter(projectOf([southBay()], { walls }), { x: 1000, y: 0 })).toBe(3000)
  })

  it('does not move it for a move across the wall', () => {
    expect(positionAfter(projectOf([southBay()]), { x: 0, y: 500 })).toBe(SAMPLE_POSITION)
  })

  it('stops it at the ends of the wall, one wall thickness from each', () => {
    const project = projectOf([southBay()])

    expect(positionAfter(project, { x: FAR_RIGHT, y: 0 })).toBe(6650)
    expect(positionAfter(project, { x: FAR_LEFT, y: 0 })).toBe(1350)
  })

  it('stops it at a door on either side, with the two touching', () => {
    // The door on the right stands from 5550 to 6450, so the bay stops with its right edge there.
    const right = projectOf([southBay()], { openings: [door('d-right', 6000, 900)] })
    // The door on the left stands from 1000 to 2000, so the bay stops with its left edge there.
    const left = projectOf([southBay()], { openings: [door('d-left', 1500, 1000)] })

    expect(positionAfter(right, { x: FAR_RIGHT, y: 0 })).toBe(4350)
    expect(positionAfter(left, { x: FAR_LEFT, y: 0 })).toBe(3200)
  })

  it('stops it at an opening where it is drawn, which is clamped onto the wall', () => {
    // A door stored from 7450 to 8350 is drawn from 7100 to 8000, its jambs kept on the wall.
    const project = projectOf([southBay()], { openings: [door('d-far', 7900, 900)] })

    expect(positionAfter(project, { x: FAR_RIGHT, y: 0 })).toBe(5900)
  })

  it('stops it at another bay on either side, with the two touching', () => {
    const neighbor = (position: number, width: number): Bay =>
      sampleBoxBay({ id: 'neighbor', side: 'negative', position, width })
    // From 900 to 2100: the bay stops with its left edge at 2100.
    const left = projectOf([southBay(), neighbor(1500, 1200)])
    // From 6000 to 7000: the bay stops with its right edge at 6000.
    const right = projectOf([southBay(), neighbor(6500, 1000)])

    expect(positionAfter(left, { x: FAR_LEFT, y: 0 })).toBe(3300)
    expect(positionAfter(right, { x: FAR_RIGHT, y: 0 })).toBe(4800)
  })

  it('stops it at another bay where that bay is drawn, slid back from the end of the wall', () => {
    // Stored from 7300 to 8300, it is drawn from 6850 to 7850, one wall thickness from the end.
    const far = sampleBoxBay({ id: 'far', side: 'negative', position: 7800, width: 1000 })

    expect(positionAfter(projectOf([southBay(), far]), { x: FAR_RIGHT, y: 0 })).toBe(5650)
  })

  it('is not stopped by a bay that is set aside', () => {
    // Too wide for its wall, so it is set aside and nothing of it stands on the wall.
    const aside = sampleBoxBay({ id: 'aside', side: 'negative', width: 9000 })
    const project = projectOf([southBay(), aside])

    expect(positionAfter(project, { x: FAR_RIGHT, y: 0 })).toBe(6650)
    expect(positionAfter(project, { x: FAR_LEFT, y: 0 })).toBe(1350)
  })

  it('keeps it where it stands when it already touches what stops it', () => {
    const project = projectOf([southBay()], { openings: [door('d-right', 6000, 900)] })

    const touching = translated(project, { x: FAR_RIGHT, y: 0 })

    expect(positionAfter(touching, { x: 100, y: 0 })).toBe(4350)
  })

  it('moves only the bays that the ids name, on whichever floor, and leaves the other floors alone', () => {
    const ground = houseFloor([
      southBay({ id: 'a' }),
      southBay({ id: 'b', position: 6500, width: 1000 }),
    ])
    const upper = { ...houseFloor([southBay({ id: 'c' })]), id: 'upper' }
    const project = houseProject(ground, upper)

    const moved = translated(project, { x: -500, y: 0 }, 'c')

    expect(moved.floors[0]).toBe(ground)
    expect(moved.floors[1]?.bays?.map(({ id, position }) => [id, position])).toEqual([['c', 3500]])
  })

  it('returns the project it received when the ids name no bay', () => {
    const project = projectOf([southBay()])

    expect(translated(project, { x: 500, y: 0 }, 'missing')).toBe(project)
  })

  it('does not change the project it received', () => {
    const project = projectOf([southBay()])
    const before = structuredClone(project)

    translated(project, { x: 500, y: 0 })

    expect(project).toEqual(before)
  })
})
