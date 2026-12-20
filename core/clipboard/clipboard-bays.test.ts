import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { CommandRegistry } from '../commands/command-registry'
import { Dispatcher } from '../commands/dispatcher'
import { pasteEntities, registerTransformCommands } from '../commands/handlers/transform-commands'
import type { ProjectCommandMap } from '../commands/project-command-map'
import type { Bay } from '../model/bay'
import type { Floor, Project } from '../model/types'
import {
  buildClipboardSnapshot,
  deserializeClipboard,
  instantiateClipboard,
  serializeClipboard,
} from './clipboard'

const OFFSET = { x: 300, y: 300 }
const NORTH_BAY_POSITION = 2500

/** The house with the sample bay on its south wall and a second bay on its north wall. */
function floorWithTwoBays(): Floor {
  const north = southBay({ id: 'bay-2', hostWallId: 'north', position: NORTH_BAY_POSITION })
  return houseFloor([southBay(), north])
}

function sequentialMintId(): () => string {
  let next = 0
  return () => {
    next += 1
    return `copy-${String(next)}`
  }
}

function bayIds(bays: readonly Bay[] | undefined): string[] {
  return (bays ?? []).map(({ id }) => id)
}

describe('copying a wall with its bays', () => {
  it('takes the bays that stand on the selected walls and no others', () => {
    const floor = floorWithTwoBays()

    expect(bayIds(buildClipboardSnapshot(floor, ['south']).bays)).toEqual(['bay-1'])
    expect(bayIds(buildClipboardSnapshot(floor, ['north']).bays)).toEqual(['bay-2'])
    expect(bayIds(buildClipboardSnapshot(floor, ['south', 'north']).bays)).toEqual([
      'bay-1',
      'bay-2',
    ])
    expect(bayIds(buildClipboardSnapshot(floor, ['east']).bays)).toEqual([])
  })

  it('leaves the bay of a wall behind when only another wall is copied, as it does an opening', () => {
    const snapshot = buildClipboardSnapshot(floorWithTwoBays(), ['east', 'west'])

    expect(snapshot.walls.map(({ id }) => id)).toEqual(['east', 'west'])
    expect(bayIds(snapshot.bays)).toEqual([])
  })

  it('gives the pasted bay a new id and the new wall as its host, with the rest of its record', () => {
    const floor = floorWithTwoBays()
    const snapshot = buildClipboardSnapshot(floor, ['south'])

    const pasted = instantiateClipboard(snapshot, OFFSET, sequentialMintId())

    const [wall] = pasted.walls
    const [bay] = pasted.bays ?? []
    expect(pasted.walls).toHaveLength(1)
    expect(pasted.bays).toHaveLength(1)
    expect(bay?.id).not.toBe('bay-1')
    expect(bay?.hostWallId).toBe(wall?.id)
    expect({ ...bay, id: '', hostWallId: '' }).toEqual({ ...southBay(), id: '', hostWallId: '' })
  })

  it('counts the pasted bay among the new ids, none of them twice', () => {
    const snapshot = buildClipboardSnapshot(floorWithTwoBays(), ['south'])

    const pasted = instantiateClipboard(snapshot, OFFSET, sequentialMintId())

    expect(pasted.ids).toContain(pasted.bays?.[0]?.id)
    expect(new Set(pasted.ids).size).toBe(pasted.ids.length)
  })

  it('pastes no bay whose host wall was not copied', () => {
    const lone = { walls: [], openings: [], dimensions: [], bays: [southBay()] }

    expect(instantiateClipboard(lone, OFFSET, sequentialMintId()).bays ?? []).toEqual([])
  })

  it('keeps the bays through the text of the clipboard', () => {
    const snapshot = buildClipboardSnapshot(floorWithTwoBays(), ['south', 'north'])

    const restored = deserializeClipboard(serializeClipboard(snapshot))

    expect(restored).toEqual(snapshot)
    expect(bayIds(restored?.bays)).toEqual(['bay-1', 'bay-2'])
  })

  it('still reads a clipboard that was written before bays existed, with no bay in it', () => {
    const text = JSON.stringify({
      kind: 'vernacular/clipboard',
      version: 1,
      snapshot: { walls: [], openings: [], dimensions: [] },
    })

    const restored = deserializeClipboard(text)

    expect(restored).toBeDefined()
    expect(
      instantiateClipboard(restored ?? { walls: [], openings: [], dimensions: [] }, OFFSET).bays ??
        [],
    ).toEqual([])
  })
})

describe('pasting a wall with its bay', () => {
  function pasteSouthWall(): {
    project: Project
    before: Project
    dispatcher: Dispatcher<Project, ProjectCommandMap>
  } {
    const project = houseProject(floorWithTwoBays())
    const before = structuredClone(project)
    const registry = new CommandRegistry<Project, ProjectCommandMap>()
    registerTransformCommands(registry)
    const dispatcher = new Dispatcher(project, registry)
    const floor = project.floors[0] as Floor
    const snapshot = buildClipboardSnapshot(floor, ['south'])
    dispatcher.dispatch(pasteEntities(floor.id, instantiateClipboard(snapshot, OFFSET)))
    return { project, before, dispatcher }
  }

  it('adds the copy of the bay after the bays that were there', () => {
    const { project } = pasteSouthWall()

    const floor = project.floors[0] as Floor
    const bays = floor.bays ?? []
    const newWall = floor.walls[floor.walls.length - 1]
    expect(bayIds(bays.slice(0, 2))).toEqual(['bay-1', 'bay-2'])
    expect(bays).toHaveLength(3)
    expect(bays[2]?.hostWallId).toBe(newWall?.id)
  })

  it('takes the copy of the bay away with one undo, with the copy of the wall', () => {
    const { project, before, dispatcher } = pasteSouthWall()

    dispatcher.undo()

    expect(project).toEqual(before)
  })
})
