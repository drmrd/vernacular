import { describe, it, expect, vi } from 'vitest'
import { handleFurnitureKey } from '../plan/authoring-tool-handlers'
import {
  WALL_NODE_PREFIX,
  addFloor,
  createElementKindRegistry,
  placeFurniture,
  removeElements,
  type ElementRef,
} from '../../core'
import { testElementKind } from '../../core/elements/element-kind-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { FIXTURE_IDS } from '../../core/commands/testing/extensions-fixture'
import {
  buildContext,
  commandById,
  documentContext,
  sofaLibraryItem,
  sofaPiece,
} from './editor-commands-test-support'
import type { CommandContext } from './command'
import { rejectedOutcome } from '../plan/rejected-outcome-test-support'

const SEVEN_KINDS = [
  WALL_NODE_PREFIX + FIXTURE_IDS.sideWall,
  `furniture:${FIXTURE_IDS.furniture}`,
  `stair:${FIXTURE_IDS.spareStair}`,
  `underlay:${FIXTURE_IDS.spareUnderlay}`,
  `chimney:${FIXTURE_IDS.spareChimney}`,
  `roof:${FIXTURE_IDS.spareRoof}`,
  `porch:${FIXTURE_IDS.sparePorch}`,
]

describe('delete-selection over one element of every kind', () => {
  it('dispatches one remove command that names the seven elements in selection order', () => {
    const { context } = documentContext()
    context.selection.setSelection(SEVEN_KINDS.map(elementRefOf))
    const dispatch = vi.spyOn(context.session, 'dispatch')

    commandById('delete-selection').run(context)

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith(removeElements(SEVEN_KINDS.map(elementRefOf)))
  })

  it('returns the document it started from after one undo', () => {
    const { context, before } = documentContext()
    context.selection.setSelection(SEVEN_KINDS.map(elementRefOf))

    commandById('delete-selection').run(context)
    context.session.undo()

    expect(context.session.getProject()).toEqual(before)
  })

  it('leaves the selection empty', () => {
    const { context } = documentContext()
    context.selection.setSelection(SEVEN_KINDS.map(elementRefOf))

    commandById('delete-selection').run(context)

    expect(context.selection.getSelectedIds().size).toBe(0)
  })
})

describe('delete-selection with nothing to delete', () => {
  it('dispatches nothing, keeps the selection, and is disabled for rooms only', () => {
    const { context } = documentContext()
    context.selection.setSelection([elementRefOf(FIXTURE_IDS.roomKey)])
    const dispatch = vi.spyOn(context.session, 'dispatch')
    const deleteSelection = commandById('delete-selection')

    deleteSelection.run(context)

    expect(dispatch).not.toHaveBeenCalled()
    expect(context.selection.getSelectedIds().size).toBe(1)
    expect(deleteSelection.isEnabled(context)).toBe(false)
  })

  it('dispatches nothing when the registry holds the kind of the selection without a remove', () => {
    const { context, wallId } = buildContext()
    const kinds = createElementKindRegistry([testElementKind({ id: 'wall' })])
    context.selection.select(elementRefOf(WALL_NODE_PREFIX + wallId))
    const dispatch = vi.spyOn(context.session, 'dispatch')

    commandById('delete-selection').run({ ...context, kinds })

    expect(dispatch).not.toHaveBeenCalled()
    expect(context.session.getSceneGraph().walls).toHaveLength(1)
  })
})

describe('delete-selection with a removable selection', () => {
  it('dispatches once for two furniture pieces', () => {
    const { context, floorId } = buildContext()
    context.session.dispatch(placeFurniture(floorId, sofaPiece('f1')))
    context.session.dispatch(placeFurniture(floorId, sofaPiece('f2')))
    context.selection.setSelection(['furniture:f1', 'furniture:f2'].map(elementRefOf))
    const dispatch = vi.spyOn(context.session, 'dispatch')

    commandById('delete-selection').run(context)

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(0)
  })

  it('names the wall only for a selection of a wall and a room', () => {
    const { context } = documentContext()
    const wall = elementRefOf(WALL_NODE_PREFIX + FIXTURE_IDS.sideWall)
    context.selection.setSelection([wall, elementRefOf(FIXTURE_IDS.roomKey)])
    const dispatch = vi.spyOn(context.session, 'dispatch')

    commandById('delete-selection').run(context)

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith(removeElements([wall]))
  })

  it('is enabled only with a selection and removes the wall while clearing the selection', () => {
    const { context, wallId } = buildContext()
    const deleteSelection = commandById('delete-selection')

    expect(deleteSelection.isEnabled(context)).toBe(false)

    context.selection.select(elementRefOf(WALL_NODE_PREFIX + wallId))
    expect(deleteSelection.isEnabled(context)).toBe(true)

    deleteSelection.run(context)

    expect(context.session.getSceneGraph().walls).toHaveLength(0)
    expect(context.selection.getSelectedIds().size).toBe(0)
  })

  it('is enabled with no active floor', () => {
    const { context } = documentContext()
    context.selection.select(elementRefOf(WALL_NODE_PREFIX + FIXTURE_IDS.sideWall))

    expect(commandById('delete-selection').isEnabled({ ...context, activeFloorId: null })).toBe(
      true,
    )
  })

  it('removes a selected furniture piece, which the selection holds under its element key', () => {
    const { context, floorId } = buildContext()
    context.session.dispatch(placeFurniture(floorId, sofaPiece('f1')))
    context.selection.select(elementRefOf('furniture:f1'))

    commandById('delete-selection').run(context)

    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(0)
    expect(context.selection.getSelectedIds().size).toBe(0)
  })

  it('removes a furniture piece and a wall together in one step', () => {
    const { context, floorId, wallId } = buildContext()
    context.session.dispatch(placeFurniture(floorId, sofaPiece('f1')))
    context.selection.setSelection(['furniture:f1', WALL_NODE_PREFIX + wallId].map(elementRefOf))
    const dispatch = vi.spyOn(context.session, 'dispatch')

    commandById('delete-selection').run(context)

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(0)
    expect(context.session.getSceneGraph().walls).toHaveLength(0)
    expect(context.selection.getSelectedIds().size).toBe(0)
  })

  it('keeps a furniture piece when the selected element is of another kind with the same id', () => {
    const { context, floorId } = buildContext()
    context.session.dispatch(placeFurniture(floorId, sofaPiece('f1')))
    context.selection.select(elementRefOf('sofa:f1'))

    commandById('delete-selection').run(context)

    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(1)
  })

  it('removes the furniture piece the place-furniture tool just dropped and selected', () => {
    const { context } = buildContext()
    handleFurnitureKey({
      session: context.session,
      selection: context.selection,
      activeFloorId: context.activeFloorId,
      candidate: { x: 1000, y: 1000 },
      setCandidate: vi.fn(),
      setAnnouncement: vi.fn(),
      event: new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }),
      armed: sofaLibraryItem,
      rotation: 0,
    })
    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(1)

    commandById('delete-selection').run(context)

    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(0)
  })
})

describe('delete-selection with another floor active', () => {
  it('removes a wall selected on a floor that is not active where it is stored, in one undo step', () => {
    const { context, floorId, wallId } = buildContext()
    context.session.dispatch(addFloor('Upper'))
    const upperFloorId = context.session.getProject().floors[1]!.id
    const before = structuredClone(context.session.getProject())
    context.selection.select(elementRefOf(WALL_NODE_PREFIX + wallId))

    commandById('delete-selection').run({ ...context, activeFloorId: upperFloorId })

    expect(context.session.getProject().floors.find((f) => f.id === floorId)!.walls).toHaveLength(0)
    context.session.undo()
    expect(context.session.getProject()).toEqual(before)
  })
})

const SIDE_WALL = elementRefOf(WALL_NODE_PREFIX + FIXTURE_IDS.sideWall)
const REFUSAL = { rule: 'floor/missing', message: 'No such floor', detail: null } as const

/** The context of the document with one more listener, the one that speaks a delete. */
function announcingContext(keys: readonly ElementRef[]) {
  const { context } = documentContext()
  context.selection.setSelection(keys)
  const announceDeleted = vi.fn<(elements: readonly ElementRef[]) => void>()
  return { context: { ...context, announceDeleted }, announceDeleted }
}

/** Adds a piece and takes it back with an undo, which leaves it selectable and not stored. */
function placeAndUndoAPiece(context: CommandContext): ElementRef {
  context.session.dispatch(placeFurniture(FIXTURE_IDS.groundFloor, sofaPiece('undone')))
  context.session.undo()
  return elementRefOf('furniture:undone')
}

describe('what delete-selection says it deleted', () => {
  it('names the removed elements, after the delete and the clear of the selection', () => {
    const room = elementRefOf(FIXTURE_IDS.roomKey)
    const { context, announceDeleted } = announcingContext([SIDE_WALL, room])
    const atTheCall = vi.fn()
    announceDeleted.mockImplementation(() =>
      atTheCall({
        walls: context.session.getProject().floors.flatMap((floor) => floor.walls.map((w) => w.id)),
        selected: context.selection.getSelectedIds().size,
      }),
    )

    commandById('delete-selection').run(context)

    expect(announceDeleted.mock.calls).toEqual([[[SIDE_WALL]]])
    expect(atTheCall).toHaveBeenCalledWith({
      walls: expect.not.arrayContaining([FIXTURE_IDS.sideWall]),
      selected: 0,
    })
  })

  it('leaves out an element that an undo had removed before', () => {
    const { context, announceDeleted } = announcingContext([])
    context.selection.setSelection([placeAndUndoAPiece(context), SIDE_WALL])

    commandById('delete-selection').run(context)

    expect(announceDeleted.mock.calls).toEqual([[[SIDE_WALL]]])
  })

  it('says nothing when an undo had removed all that is selected', () => {
    const { context, announceDeleted } = announcingContext([])
    context.selection.select(placeAndUndoAPiece(context))

    commandById('delete-selection').run(context)

    expect(announceDeleted).not.toHaveBeenCalled()
  })

  it('says nothing when the removal is rejected', () => {
    const { context, announceDeleted } = announcingContext([SIDE_WALL])
    vi.spyOn(context.session, 'dispatch').mockReturnValue(rejectedOutcome(REFUSAL))

    commandById('delete-selection').run(context)

    expect(announceDeleted).not.toHaveBeenCalled()
  })
})
