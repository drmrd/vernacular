import { describe, expect, it } from 'vitest'
import type { Project } from '../../core'
import { createDragTransaction } from '../../editor/plan/drag-transaction'
import { drawPlan } from '../../editor/plan/draw-plan'
import { recordingContext } from '../../editor/plan/draw-plan-test-fixtures'
import { createEditorSession } from '../../session/testing'
import { countChangedMessage, readBaseline } from './baseline-file'
import { REFERENCE_EDITS, createReferenceProject } from './reference-project'
import { referenceDrawOptions } from './reference-plan-scene'
import { countChanges, noChanges, updateOneView, type EditChanges } from './scene-group-counts'

const GROUPS_MESSAGE = countChangedMessage('count of 3D groups rebuilt by a step of a drag')
const DRAW_MESSAGE = countChangedMessage('plan draw operation count after a step of a drag')

const EDITS = REFERENCE_EDITS.map((edit, index) => ({ name: edit.name, index }))

function recordedGroups(): Record<string, EditChanges> {
  return readBaseline('baseline-scene-rebuild.json') as Record<string, EditChanges>
}

/** The context calls of one redraw of the ground floor. */
function drawCount(project: Project): number {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, referenceDrawOptions(project, project.floors[0]!))
  return recorder.ops.length
}

/** The groups that the first update of a drag rebuilds, and then those that its commit rebuilds. */
function measureUpdateAndCommit(editIndex: number): { step: EditChanges; commit: EditChanges } {
  const edit = REFERENCE_EDITS[editIndex]!
  const session = createEditorSession(createReferenceProject())
  const reconcile = updateOneView()
  const before = reconcile(session)
  const drag = createDragTransaction(session, edit.name)

  drag.update([edit.command(createReferenceProject())])
  const duringDrag = reconcile(session)
  drag.commit()
  const afterCommit = reconcile(session)

  return {
    step: countChanges(before, duringDrag),
    commit: countChanges(duringDrag, afterCommit),
  }
}

describe('a step of a drag on the reference project', () => {
  it.each(EDITS)(
    'the $name step rebuilds, removes, and adds the 3D groups that the baseline records',
    ({ name, index }) => {
      expect(measureUpdateAndCommit(index).step, GROUPS_MESSAGE).toEqual(recordedGroups()[name])
    },
  )

  it.each(EDITS)('the commit after the $name step rebuilds no 3D group', ({ index }) => {
    expect(measureUpdateAndCommit(index).commit).toEqual(noChanges())
  })

  it.each(EDITS)(
    'the plan redraws the ground floor after the $name step with the context calls of the same edit made at once',
    ({ index }) => {
      const edit = REFERENCE_EDITS[index]!
      const dragged = createEditorSession(createReferenceProject())
      createDragTransaction(dragged, edit.name).update([edit.command(createReferenceProject())])
      const atOnce = createEditorSession(createReferenceProject())
      atOnce.dispatch(edit.command(createReferenceProject()))

      expect(drawCount(dragged.getProject()), DRAW_MESSAGE).toBe(drawCount(atOnce.getProject()))
    },
  )
})
