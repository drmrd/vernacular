import { beforeAll, describe, expect, it } from 'vitest'
import { createEditorSession } from '../../session/testing'
import {
  countChangedMessage,
  isUpdatingBaseline,
  readBaseline,
  writeBaseline,
} from './baseline-file'
import { REFERENCE_EDITS, createReferenceProject, type ReferenceEdit } from './reference-project'
import {
  countByKind,
  countChanges,
  noChanges,
  updateOneView,
  type EditChanges,
} from './scene-group-counts'

const BASELINE_FILE = 'baseline-scene-rebuild.json'
const GATE_MESSAGE = countChangedMessage('count of 3D groups rebuilt, removed, or added')
const RENAME_EDIT = 'rename-project'

/**
 * Reads the identities before the edit updates the view again: a reused group moves to the new
 * root.
 * The session edits its document in place, so the command is built from a second, identical
 * reference project. The command then reads the document as it was before the edit and shares
 * no object with the document the session changes.
 */
function measureEdit(edit: ReferenceEdit): EditChanges {
  const session = createEditorSession(createReferenceProject())
  const reconcile = updateOneView()
  const before = reconcile(session)
  session.dispatch(edit.command(createReferenceProject()))
  return countChanges(before, reconcile(session))
}

function measureEveryEdit(): Record<string, EditChanges> {
  return Object.fromEntries(REFERENCE_EDITS.map((edit) => [edit.name, measureEdit(edit)]))
}

function recordedCounts(): Record<string, EditChanges> {
  return readBaseline(BASELINE_FILE) as Record<string, EditChanges>
}

describe('the 3D groups rebuilt by each reference edit', () => {
  const measured = measureEveryEdit()

  beforeAll(() => {
    if (isUpdatingBaseline()) {
      writeBaseline(BASELINE_FILE, measured)
    }
  })

  it('reads an element id for every group of every kind in the framed scene', () => {
    const session = createEditorSession(createReferenceProject())
    const graph = session.getSceneGraph()
    const tracked = countByKind(updateOneView()(session))

    expect(tracked).toEqual({
      floor: graph.nodes.length,
      wallGroup: graph.nodes.length,
      room: graph.rooms.length,
      opening: graph.openings.length,
      furniture: graph.furniture.length,
    })
  })

  it('records a count for every reference edit and no other', () => {
    expect(Object.keys(recordedCounts()).sort()).toEqual(
      REFERENCE_EDITS.map((edit) => edit.name).sort(),
    )
  })

  it.each(REFERENCE_EDITS)(
    'the $name edit rebuilds, removes, and adds the groups recorded in the baseline',
    (edit) => {
      expect(measured[edit.name], GATE_MESSAGE).toEqual(recordedCounts()[edit.name])
    },
  )

  it('renaming the project rebuilds, removes, and adds no 3D group', () => {
    expect(measured[RENAME_EDIT]).toEqual(noChanges())
  })
})
