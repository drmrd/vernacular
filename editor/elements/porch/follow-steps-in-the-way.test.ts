import { describe, expect, it, vi } from 'vitest'
import {
  addBay,
  addChimney,
  moveBay,
  moveWallEndpoint,
  pasteEntities,
  setBay,
  setBayType,
  setChimney,
  setSiteNorthBearing,
  type HouseSolid,
  type Project,
} from '../../../core'
import { houseWall, southBay } from '../../../core/bay/bay-house-test-support'
import { EAST_STACK } from '../../../core/commands/handlers/porch-steps-beside-house-test-support'
import { fence, houseWith } from '../../../core/porch/flight-beside-house-test-support'
import type { Bay } from '../../../core/model/bay'
import { createEditorSession } from '../../../session/testing'
import { recordRunStep, type KeyRun } from '../../plan/key-run'
import { followStepsInTheWay } from './follow-steps-in-the-way'
import { stackAt } from './steps-in-the-way-test-support'

type Session = ReturnType<typeof createEditorSession>

/** Places along the south wall where the sample bay is in the way of the steps, and clear. */
const MET_PLACE_MM = 4000
const CLEAR_PLACE_MM = 6000
const CLEAR_STACK_X_MM = 5000

const BAY = southBay()
const THE_BAY = `bay:${BAY.id}`
const THE_STACK = `chimney:${EAST_STACK.id}`

/** A wall and the bay on it under new ids, which is what a paste of a bayed wall sends. */
const COPY_WALL = houseWall('copy', { x: 300, y: 300 }, { x: 8300, y: 300 })
const COPY_BAY = southBay({ id: 'bay-copy', hostWallId: COPY_WALL.id, position: 3000 })
const PASTE = pasteEntities('ground', {
  walls: [COPY_WALL],
  openings: [],
  dimensions: [],
  bays: [COPY_BAY],
  ids: [COPY_WALL.id, COPY_BAY.id],
})

const moveBayTo = (position: number) => moveBay('ground', BAY.id, position)
const moveStackTo = (x: number) => setChimney(EAST_STACK.id, { position: stackAt(x).position })

/** Lets the turn of an edit end, which is when the follower speaks. */
async function turnOf(edit: () => unknown = () => {}): Promise<void> {
  edit()
  await Promise.resolve()
}

function follow(session: Session) {
  const onMet = vi.fn<(solid: HouseSolid) => void>()
  const stop = followStepsInTheWay(session, onMet)
  const told = () => onMet.mock.calls.map(([solid]) => `${solid.kind}:${solid.id}`)
  return { told, stop }
}

function followed(project: Project) {
  const session = createEditorSession(project)
  return { session, ...follow(session) }
}

const bayOf = (session: Session) => session.getProject().floors[0]?.bays?.[0]

interface BayChange {
  label: string
  bays: Bay[]
  edit: (session: Session) => unknown
  met: string
}

const BAY_CHANGES: BayChange[] = [
  {
    label: 'a bay window is added',
    bays: [],
    edit: (session) => session.dispatch(addBay('ground', BAY)),
    met: THE_BAY,
  },
  {
    label: 'a wall is pasted with its bay window',
    bays: [],
    edit: (session) => session.dispatch(PASTE),
    met: `bay:${COPY_BAY.id}`,
  },
  {
    label: 'one step of two commands adds a bay window',
    bays: [],
    edit: (session) =>
      session.transact('Add a bay', [addBay('ground', BAY), setSiteNorthBearing(90)]),
    met: THE_BAY,
  },
  {
    label: 'a bay window moves along its wall',
    bays: [southBay({ position: CLEAR_PLACE_MM })],
    edit: (session) => session.dispatch(moveBayTo(MET_PLACE_MM)),
    met: THE_BAY,
  },
  {
    label: 'the brackets under a bay window are taken off',
    bays: [southBay({ support: 'bracket' })],
    edit: (session) => session.dispatch(setBay('ground', BAY.id, { support: null })),
    met: THE_BAY,
  },
]

const OTHER_PARTS = [
  {
    label: 'a chimney is added',
    project: houseWith(),
    command: addChimney(EAST_STACK),
    met: THE_STACK,
  },
  {
    label: 'the end of a wall moves into them',
    project: houseWith({ walls: [fence(-2500)] }),
    command: moveWallEndpoint('ground', 'fence', 'end', { x: 2600, y: -500 }),
    met: 'wall:fence',
  },
]

describe('the follower of porch steps that an edit puts the house in the way of', () => {
  it.each(BAY_CHANGES)('names the bay window once when $label', async ({ bays, edit, met }) => {
    const { session, told } = followed(houseWith({ bays }))

    await turnOf(() => edit(session))

    expect(told()).toEqual([met])
  })

  it.each(OTHER_PARTS)('names the part when $label', async ({ project, command, met }) => {
    const { session, told } = followed(project)

    await turnOf(() => session.dispatch(command))

    expect(told()).toEqual([met])
  })

  it('says nothing when a bay window in the steps changes its type', async () => {
    const { session, told } = followed(houseWith({ bays: [BAY] }))

    await turnOf(() => session.dispatch(setBayType('ground', BAY.id, 'box-bay')))

    expect(bayOf(session)?.type).toBe('box-bay')
    expect(told()).toEqual([])
  })

  it('says nothing of a meeting that the project has already, at the start or after an edit', async () => {
    const { session, told } = followed(houseWith({ bays: [BAY] }))
    await turnOf()

    await turnOf(() => session.dispatch(setBay('ground', BAY.id, { width: 2600 })))

    expect(bayOf(session)?.width).toBe(2600)
    expect(told()).toEqual([])
  })

  it('says nothing more for an undo and a redo of the edit it named', async () => {
    const { session, told } = followed(houseWith())
    await turnOf(() => session.dispatch(addBay('ground', BAY)))

    await turnOf(() => session.undo())
    await turnOf(() => session.redo())

    expect(bayOf(session)?.id).toBe(BAY.id)
    expect(told()).toEqual([THE_BAY])
  })
})

describe('the first changes that the follower of porch steps hears', () => {
  it('says nothing for an undo that puts a bay window back in the steps', async () => {
    const session = createEditorSession(houseWith({ bays: [BAY] }))
    session.dispatch(moveBayTo(CLEAR_PLACE_MM))
    const { told } = follow(session)

    await turnOf(() => session.undo())

    expect(bayOf(session)?.position).toBe(MET_PLACE_MM)
    expect(told()).toEqual([])
  })

  it('says nothing for a redo that puts a bay window in the steps', async () => {
    const session = createEditorSession(houseWith())
    session.dispatch(addBay('ground', BAY))
    session.undo()
    const { told } = follow(session)

    await turnOf(() => session.redo())

    expect(bayOf(session)?.id).toBe(BAY.id)
    expect(told()).toEqual([])
  })
})

describe('a meeting that starts again', () => {
  it('is named again after the bay window was moved clear', async () => {
    const { session, told } = followed(houseWith())
    await turnOf(() => session.dispatch(addBay('ground', BAY)))

    await turnOf(() => session.dispatch(moveBayTo(CLEAR_PLACE_MM)))
    await turnOf(() => session.dispatch(moveBayTo(MET_PLACE_MM)))

    expect(told()).toEqual([THE_BAY, THE_BAY])
  })

  it('is named again when the same edit is made after an undo of it', async () => {
    const clear = houseWith({ bays: [southBay({ position: CLEAR_PLACE_MM })] })
    const { session, told } = followed(clear)
    await turnOf(() => session.dispatch(moveBayTo(MET_PLACE_MM)))

    await turnOf(() => session.undo())
    await turnOf(() => session.dispatch(moveBayTo(MET_PLACE_MM)))

    expect(told()).toEqual([THE_BAY, THE_BAY])
  })
})

/** The follower of a house whose chimney stands clear of the steps. */
const followedWithAClearStack = () => followed(houseWith({ chimneys: [stackAt(CLEAR_STACK_X_MM)] }))

describe('the follower of porch steps during a drag and a run of keys', () => {
  it('speaks at the release of a drag, and reads no saved project before it', async () => {
    const { session, told } = followedWithAClearStack()
    const reads = vi.spyOn(session, 'getCommittedProject')
    const drag = session.beginTransaction('Move chimney')

    await turnOf(() => drag.replace([moveStackTo(2900)]))
    await turnOf(() => drag.replace([moveStackTo(2800)]))

    expect(told()).toEqual([])
    expect(reads).not.toHaveBeenCalled()
    await turnOf(() => drag.commit())
    expect(told()).toEqual([THE_STACK])
  })

  it('says nothing for a drag that is given up', async () => {
    const { session, told } = followedWithAClearStack()
    const drag = session.beginTransaction('Move chimney')
    await turnOf(() => drag.replace([moveStackTo(2800)]))

    await turnOf(() => drag.discard())

    expect(told()).toEqual([])
  })

  it('speaks once for a run of keys that keeps the meeting, and not for its undo', async () => {
    const { session, told } = followedWithAClearStack()
    const run: KeyRun = {}

    for (const x of [4000, 3000, 2900, 2800, 2700]) {
      await turnOf(() => recordRunStep(session, run, moveStackTo(x)))
    }
    expect(told()).toEqual([THE_STACK])

    await turnOf(() => session.undo())
    expect(session.getProject().chimneys?.[0]?.position.x).toBe(CLEAR_STACK_X_MM)
    expect(told()).toEqual([THE_STACK])
  })
})

describe('the follower of porch steps once it is stopped', () => {
  it('says nothing for a later edit', async () => {
    const { session, told, stop } = followed(houseWith())
    stop()

    await turnOf(() => session.dispatch(addBay('ground', BAY)))

    expect(told()).toEqual([])
  })

  it('says nothing for an edit whose turn has not ended', async () => {
    const { session, told, stop } = followed(houseWith())

    await turnOf(() => {
      session.dispatch(addBay('ground', BAY))
      stop()
    })

    expect(told()).toEqual([])
  })
})
