import { describe, expect, it } from 'vitest'
import {
  createFurnitureInstance,
  DEFAULT_MAX_HISTORY,
  placeFurniture,
  renameProject,
} from '../../core'
import { projectReferring } from '../../storage/zip/zip-test-kit'
import { committedSnapshot } from './committed-snapshot'
import { createEditorSession, type EditorSession } from './editor-session'

const SOFA = 'a'.repeat(64)

/** A session that placed one sofa, as its newest step. */
function sessionAfterPlacingASofa(): EditorSession {
  const session = createEditorSession(projectReferring([]))
  const sofa = createFurnitureInstance({
    assetRef: { scope: 'user', contentHash: SOFA },
    position: { x: 0, y: 0 },
    footprint: { width: 600, depth: 600 },
  })
  session.dispatch(placeFurniture(session.getProject().floors[0]!.id, sofa))
  return session
}

function takeBackNewest(session: EditorSession): void {
  const outcome = session.revert(session.standingStep()!)
  expect(outcome.status).toBe('applied')
}

describe('what a session keeps of a step that was taken back', () => {
  it('holds the asset of the step while an undo can bring it back, and no longer', () => {
    const session = sessionAfterPlacingASofa()
    takeBackNewest(session)
    for (let edit = 1; edit < DEFAULT_MAX_HISTORY; edit += 1) {
      session.dispatch(renameProject(`House ${edit}`))
    }

    expect(session.heldAssetHashes()).toEqual(new Set([SOFA]))
    session.dispatch(renameProject('One edit more'))
    expect(session.heldAssetHashes()).toEqual(new Set())
  })

  it('leaves the step in a save that started before it was taken back', () => {
    const session = sessionAfterPlacingASofa()
    const saving = committedSnapshot(session)

    takeBackNewest(session)

    expect(saving.floors[0]!.furniture).toHaveLength(1)
    expect(committedSnapshot(session).floors[0]!.furniture).toHaveLength(0)
  })

  it('takes nothing back while a drag is open, and saves the project without the drag', () => {
    const session = sessionAfterPlacingASofa()
    const placed = session.standingStep()!
    const drag = session.beginTransaction('Rename')
    drag.dispatch(renameProject('Half typed'))

    expect(session.revert(placed)).toEqual({ status: 'unchanged' })

    expect(drag.isOpen()).toBe(true)
    const saved = committedSnapshot(session)
    expect(saved.meta.name).not.toBe('Half typed')
    expect(saved.floors[0]!.furniture).toHaveLength(1)
  })
})
