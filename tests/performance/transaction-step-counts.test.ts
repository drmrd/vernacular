import { describe, expect, it } from 'vitest'
import { createEditorSession } from '../../session/testing'
import { countChangedMessage, readBaseline } from './baseline-file'
import { REFERENCE_EDITS, createReferenceProject } from './reference-project'
import { countChanges, noChanges, updateOneView, type EditChanges } from './scene-group-counts'

const GATE_MESSAGE = countChangedMessage('count of 3D groups rebuilt by a step of a transaction')

function recordedCounts(): Record<string, EditChanges> {
  return readBaseline('baseline-scene-rebuild.json') as Record<string, EditChanges>
}

/**
 * The groups that a step of the edit rebuilds, and then the groups that the commit rebuilds. The
 * command is built from a second reference project, as the gate of the single edit does.
 */
function measureStepAndCommit(editIndex: number): { step: EditChanges; commit: EditChanges } {
  const edit = REFERENCE_EDITS[editIndex]!
  const session = createEditorSession(createReferenceProject())
  const reconcile = updateOneView()
  const before = reconcile(session)
  const transaction = session.beginTransaction(edit.name)

  transaction.dispatch(edit.command(createReferenceProject()))
  const duringTransaction = reconcile(session)
  transaction.commit()
  const afterCommit = reconcile(session)

  return {
    step: countChanges(before, duringTransaction),
    commit: countChanges(duringTransaction, afterCommit),
  }
}

describe('the 3D groups rebuilt by a step of a transaction', () => {
  it.each(REFERENCE_EDITS.map((edit, index) => ({ name: edit.name, index })))(
    'the $name step rebuilds, removes, and adds the groups that the edit records in the baseline',
    ({ name, index }) => {
      expect(measureStepAndCommit(index).step, GATE_MESSAGE).toEqual(recordedCounts()[name])
    },
  )

  it.each(REFERENCE_EDITS.map((edit, index) => ({ name: edit.name, index })))(
    'the commit after the $name step rebuilds, removes, and adds no 3D group',
    ({ index }) => {
      expect(measureStepAndCommit(index).commit).toEqual(noChanges())
    },
  )
})
