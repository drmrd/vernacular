import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { createWall } from '../../model/factories'
import type { Opening, Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { moveBay, setBay } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  HOST_WALL_ID,
  bayDispatcher,
  doorOnHostWall,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

// The host wall is 8000 long and 100 thick, so a bay keeps 100 from each end of it. The sample
// bay, canted and 2400 wide, stands from 2800 to 5200.
function projectOf(others: Bay[], openings: Opening[] = []): Project {
  const project = projectWithBays({ ground: [sampleBay(), ...others], openings })
  const [ground, ...upper] = project.floors
  if (ground === undefined) throw new Error('The project has a ground floor')
  const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: HOST_WALL_ID, thickness: 100 })
  return { ...project, floors: [{ ...ground, walls: [wall] }, ...upper] }
}

function firstBayAfter(project: Project, command: ProjectCommand): Bay | undefined {
  bayDispatcher(project).dispatch(command)
  return groundBays(project)?.[0]
}

function expectRefused(project: Project, command: ProjectCommand, cause: string): void {
  const before = structuredClone(project)

  expectMessage(refusalOf(bayDispatcher(project), command), cause)
  expect(project).toEqual(before)
}

const DOOR = doorOnHostWall(6000, 900)
const MOVE = (position: number) => moveBay(GROUND_FLOOR_ID, 'bay-1', position)
const WIDEN = (width: number) => setBay(GROUND_FLOOR_ID, 'bay-1', { width })

describe('a change to a bay beside a bay that was stored past the end of its wall', () => {
  // A box bay 1000 wide that is stored from 7300 to 8300. It slides back to keep a thickness
  // of 100 and a half width of 500 from the end, so it is drawn at 7400, from 6900 to 7900.
  const far = sampleBoxBay({ id: 'bay-far', position: 7800, width: 1000 })

  it.each([
    { label: 'a move to 5900, which stands to 7100', command: MOVE(5900) },
    { label: 'a width of 6000, which stands from 1000 to 7000', command: WIDEN(6000) },
  ])('is refused for $label, which reaches the place where it is drawn', ({ command }) => {
    expectRefused(projectOf([far]), command, BAY_MESSAGES.acrossAnotherBay)
  })

  it.each([
    {
      label: 'a move to 5700, which stands to 6900',
      command: MOVE(5700),
      expected: { position: 5700 },
    },
    {
      label: 'a width of 5800, which stands to 6900',
      command: WIDEN(5800),
      expected: { width: 5800 },
    },
  ])('goes through for $label, which touches that place', ({ command, expected }) => {
    expect(firstBayAfter(projectOf([far]), command)).toMatchObject(expected)
  })
})

describe.each([
  // A canted bay 2400 wide and 1100 deep leaves a front of 200, and the least is 300.
  {
    label: 'whose front is too short',
    make: () => projectOf([sampleBay({ id: 'bay-short-front', position: 6000, depth: 1100 })]),
  },
  // A box bay that stands from 5100 to 6900 across a door from 5550 to 6450.
  {
    label: 'that stands on a door',
    make: () =>
      projectOf([sampleBoxBay({ id: 'bay-on-door', position: 6000, width: 1800 })], [DOOR]),
  },
])('a change to a bay beside a bay $label, which is set aside', ({ make }) => {
  // The sample bay moves to stand from 3100 to 5500, and widens to stand from 2500 to 5500.
  it('goes through for a move that reaches the stored place of that bay', () => {
    expect(firstBayAfter(make(), MOVE(4300))?.position).toBe(4300)
  })

  it('goes through for a width that reaches the stored place of that bay', () => {
    expect(firstBayAfter(make(), WIDEN(3000))?.width).toBe(3000)
  })
})

describe('a door under a bay that is set aside', () => {
  it('still stops a move of another bay onto it', () => {
    const onTheDoor = sampleBoxBay({ id: 'bay-on-door', position: 6000, width: 1800 })

    expectRefused(projectOf([onTheDoor], [DOOR]), MOVE(5000), BAY_MESSAGES.acrossAnOpening)
  })
})
