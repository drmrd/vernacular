import { describe, expect, it } from 'vitest'
import { NO_CHANGES } from '../commands/change-set'
import type { ChangeSet } from '../commands/change-set'
import { setFloorCeilingHeight } from '../commands/handlers/project-commands'
import type { DispatchOutcome } from '../commands/dispatch-outcome'
import { projectDispatcher } from '../commands/testing/sample-results'
import type { SceneGraph } from './scene-graph'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  twoFurnishedFloors,
  withRenamedGround,
} from './two-floor-cache-test-support'

const NAMED_KINDS = ['wall', 'room', 'opening', 'furniture']
const KINDS_READING_THEIR_FLOOR = [...NAMED_KINDS, 'roof', 'porch', 'chimney']
const NEW_CEILING_HEIGHT_MM = 3500
/** The element ids of a floor start with this prefix. */
const OWNER_PREFIX: Record<string, string> = {
  [GROUND_FLOOR_ID]: 'ground-',
  [UPPER_FLOOR_ID]: 'upper-',
}

function floorsChanged(...ids: string[]): ChangeSet {
  return { ...NO_CHANGES, floors: { ...NO_CHANGES.floors, changed: ids } }
}

/** The nodes that stand on `floorId`. A stack rises through the floors above its base, so only the one that stands on the floor counts. */
function ownNodes(graph: SceneGraph, kindId: string, floorId: string) {
  const onFloor = (graph.elements[kindId] ?? []).filter((node) => node.floorId === floorId)
  const prefix = OWNER_PREFIX[floorId] ?? ''
  return kindId === 'chimney'
    ? onFloor.filter((node) => node.element.id.startsWith(prefix))
    : onFloor
}

function appliedChanges(outcome: DispatchOutcome): ChangeSet {
  if (outcome.status !== 'applied')
    throw new Error(`expected an applied outcome, got ${outcome.status}`)
  return outcome.changes
}

describe('a warm scene graph deriver told that the own fields of a floor changed', () => {
  it.each(KINDS_READING_THEIR_FLOOR)(
    'derives fresh %s nodes for that floor and keeps the nodes of the other floor',
    (kindId) => {
      const before = twoFurnishedFloors()
      const { derive, invalidate } = createSceneGraphDeriver()
      const first = derive(before)
      const groundBefore = ownNodes(first, kindId, GROUND_FLOOR_ID)
      const upperBefore = ownNodes(first, kindId, UPPER_FLOOR_ID)

      invalidate(floorsChanged(GROUND_FLOOR_ID))
      const second = derive(withRenamedGround(before))

      const ground = ownNodes(second, kindId, GROUND_FLOOR_ID)
      const upper = ownNodes(second, kindId, UPPER_FLOOR_ID)
      expect(groundBefore.length).toBeGreaterThan(0)
      expect(ground).toHaveLength(groundBefore.length)
      ground.forEach((node, index) => expect(node).not.toBe(groundBefore[index]))
      ground.forEach((node, index) => expect(node).toEqual(groundBefore[index]))
      expect(upperBefore.length).toBeGreaterThan(0)
      expect(upper).toHaveLength(upperBefore.length)
      upper.forEach((node, index) => expect(node).toBe(upperBefore[index]))
    },
  )

  it('derives fresh nodes for every floor that the change set names', () => {
    const before = twoFurnishedFloors()
    const { derive, invalidate } = createSceneGraphDeriver()
    const first = derive(before)

    invalidate(floorsChanged(GROUND_FLOOR_ID, UPPER_FLOOR_ID))
    const second = derive({ ...before, floors: [...before.floors] })

    for (const floorId of [GROUND_FLOOR_ID, UPPER_FLOOR_ID]) {
      const nodes = ownNodes(second, 'wall', floorId)
      expect(nodes.length).toBeGreaterThan(0)
      nodes.forEach((node, index) => expect(node).not.toBe(ownNodes(first, 'wall', floorId)[index]))
    }
  })

  it('derives the same scene graph as a cold derivation', () => {
    const before = twoFurnishedFloors()
    const { derive, invalidate } = createSceneGraphDeriver()
    derive(before)
    const after = withRenamedGround(before)

    invalidate(floorsChanged(GROUND_FLOOR_ID))

    expect(derive(after)).toEqual(deriveSceneGraph(after))
  })

  it('keeps the fresh nodes of the floor on the next derivation', () => {
    const before = twoFurnishedFloors()
    const { derive, invalidate } = createSceneGraphDeriver()
    derive(before)
    invalidate(floorsChanged(GROUND_FLOOR_ID))
    const after = withRenamedGround(before)
    const fresh = derive(after)

    const again = derive(after)

    for (const kindId of KINDS_READING_THEIR_FLOOR) {
      const nodes = ownNodes(again, kindId, GROUND_FLOOR_ID)
      nodes.forEach((node, index) =>
        expect(node).toBe(ownNodes(fresh, kindId, GROUND_FLOOR_ID)[index]),
      )
    }
  })

  it('leaves every node as it was when the change set names a floor that the project does not have', () => {
    const before = twoFurnishedFloors()
    const { derive, invalidate } = createSceneGraphDeriver()
    const first = derive(before)

    invalidate(floorsChanged('floor-nowhere'))
    const second = derive(before)

    for (const kindId of KINDS_READING_THEIR_FLOOR) {
      expect(second.elements[kindId]).toEqual(first.elements[kindId])
      second.elements[kindId]?.forEach((node, index) =>
        expect(node).toBe(first.elements[kindId]?.[index]),
      )
    }
  })
})

describe('a warm scene graph deriver told of a change that names no changed floor', () => {
  const wall = { kind: 'wall', id: 'ground-wall-south' }
  const withoutChangedFloor: Array<[string, ChangeSet]> = [
    ['an empty change set', NO_CHANGES],
    ['a changed element', { ...NO_CHANGES, changed: [wall] }],
    ['a created element', { ...NO_CHANGES, created: [wall] }],
    ['a removed element', { ...NO_CHANGES, removed: [wall] }],
    [
      'a created and a removed floor',
      {
        ...NO_CHANGES,
        floors: { created: [GROUND_FLOOR_ID], changed: [], removed: [GROUND_FLOOR_ID] },
      },
    ],
    ['a changed part', { ...NO_CHANGES, parts: ['paint'] }],
  ]

  it.each(withoutChangedFloor)('keeps the nodes of every floor after %s', (_label, changes) => {
    const before = twoFurnishedFloors()
    const { derive, invalidate } = createSceneGraphDeriver()
    const first = derive(before)

    invalidate(changes)
    const second = derive(withRenamedGround(before))

    for (const kindId of KINDS_READING_THEIR_FLOOR) {
      const nodes = second.elements[kindId] ?? []
      expect(nodes.length).toBeGreaterThan(0)
      nodes.forEach((node, index) => expect(node).toBe(first.elements[kindId]?.[index]))
    }
  })
})

function wallHeights(graph: SceneGraph, floorId: string): number[] {
  return graph.walls.filter((wall) => wall.floorId === floorId).map((wall) => wall.height ?? NaN)
}

describe('a warm scene graph deriver that follows the change sets of a floor ceiling height command', () => {
  function warmProject() {
    const project = twoFurnishedFloors()
    const dispatcher = projectDispatcher(project)
    const deriver = createSceneGraphDeriver()
    const graph = deriver.derive(project)
    return { project, dispatcher, deriver, graph, oldHeight: wallHeights(graph, GROUND_FLOOR_ID) }
  }

  function expectGroundRebuiltAndUpperKept(next: SceneGraph, previous: SceneGraph) {
    for (const kindId of NAMED_KINDS) {
      const ground = ownNodes(next, kindId, GROUND_FLOOR_ID)
      ground.forEach((node, index) =>
        expect(node).not.toBe(ownNodes(previous, kindId, GROUND_FLOOR_ID)[index]),
      )
      const upper = ownNodes(next, kindId, UPPER_FLOOR_ID)
      upper.forEach((node, index) =>
        expect(node).toBe(ownNodes(previous, kindId, UPPER_FLOOR_ID)[index]),
      )
    }
  }

  it('gives the new height to the floor and rebuilds only that floor', () => {
    const { project, dispatcher, deriver, graph } = warmProject()

    const outcome = dispatcher.dispatch(
      setFloorCeilingHeight(GROUND_FLOOR_ID, NEW_CEILING_HEIGHT_MM),
    )
    deriver.invalidate(appliedChanges(outcome))
    const next = deriver.derive(project)

    expect(new Set(wallHeights(next, GROUND_FLOOR_ID))).toEqual(new Set([NEW_CEILING_HEIGHT_MM]))
    expect(wallHeights(next, UPPER_FLOOR_ID)).toEqual(wallHeights(graph, UPPER_FLOOR_ID))
    expectGroundRebuiltAndUpperKept(next, graph)
    expect(next).toEqual(deriveSceneGraph(project))
  })

  it('gives the old height back after an undo, from the change set of the undo', () => {
    const { project, dispatcher, deriver, oldHeight } = warmProject()
    deriver.invalidate(
      appliedChanges(
        dispatcher.dispatch(setFloorCeilingHeight(GROUND_FLOOR_ID, NEW_CEILING_HEIGHT_MM)),
      ),
    )
    const raised = deriver.derive(project)

    deriver.invalidate(appliedChanges(dispatcher.undo()))
    const next = deriver.derive(project)

    expect(wallHeights(next, GROUND_FLOOR_ID)).toEqual(oldHeight)
    expectGroundRebuiltAndUpperKept(next, raised)
    expect(next).toEqual(deriveSceneGraph(project))
  })

  it('gives the new height back after a redo, from the change set of the redo', () => {
    const { project, dispatcher, deriver } = warmProject()
    deriver.invalidate(
      appliedChanges(
        dispatcher.dispatch(setFloorCeilingHeight(GROUND_FLOOR_ID, NEW_CEILING_HEIGHT_MM)),
      ),
    )
    deriver.derive(project)
    deriver.invalidate(appliedChanges(dispatcher.undo()))
    const undone = deriver.derive(project)

    deriver.invalidate(appliedChanges(dispatcher.redo()))
    const next = deriver.derive(project)

    expect(new Set(wallHeights(next, GROUND_FLOOR_ID))).toEqual(new Set([NEW_CEILING_HEIGHT_MM]))
    expectGroundRebuiltAndUpperKept(next, undone)
    expect(next).toEqual(deriveSceneGraph(project))
  })
})
