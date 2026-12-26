import { describe, expect, it } from 'vitest'
import {
  createFurnitureInstance,
  DEFAULT_MAX_HISTORY,
  placeFurniture,
  removeFurniture,
  renameProject,
} from '../../core'
import { projectReferring } from '../../storage/zip/zip-test-kit'
import { createEditorSession } from './editor-session'
import type { EditorSession } from './editor-session'

const SOFA = 'a'.repeat(64)
const SCAN = 'b'.repeat(64)
const referenceTo = (contentHash: string) => ({ scope: 'user' as const, contentHash })

function emptyFloorSession(): EditorSession {
  return createEditorSession(projectReferring([]))
}

function sofaSession(): EditorSession {
  return createEditorSession(projectReferring([referenceTo(SOFA)]))
}

function floorOf(session: EditorSession) {
  const floor = session.getProject().floors[0]
  if (floor === undefined) throw new Error('Expected the project to have a floor')
  return floor
}

function placeSofa(session: EditorSession): void {
  const sofa = createFurnitureInstance({
    assetRef: referenceTo(SOFA),
    position: { x: 0, y: 0 },
    footprint: { width: 600, depth: 600 },
  })
  session.dispatch(placeFurniture(floorOf(session).id, sofa))
}

function removeSofa(session: EditorSession): void {
  const floor = floorOf(session)
  const sofa = floor.furniture[0]
  if (sofa === undefined) throw new Error('Expected a piece of furniture')
  session.dispatch(removeFurniture(floor.id, sofa.id))
}

function renameRepeatedly(session: EditorSession, times: number): void {
  for (let edit = 0; edit < times; edit += 1) session.dispatch(renameProject(`House ${edit}`))
}

describe('the asset hashes that an editor session holds', () => {
  it('holds the hashes of the furniture and the images of the project as it stands', () => {
    const session = createEditorSession(projectReferring([referenceTo(SOFA)], [referenceTo(SCAN)]))

    expect(session.heldAssetHashes()).toEqual(new Set([SOFA, SCAN]))
  })

  it('holds the hash of an asset that only undo can bring back', () => {
    const session = sofaSession()

    removeSofa(session)

    expect(session.heldAssetHashes()).toEqual(new Set([SOFA]))
  })

  it('holds the hash of an asset that only redo can bring back', () => {
    const session = emptyFloorSession()
    placeSofa(session)

    session.undo()

    expect(session.heldAssetHashes()).toEqual(new Set([SOFA]))
  })

  it('holds the hash of an asset that the open transaction added', () => {
    const session = emptyFloorSession()
    session.beginTransaction('Place a sofa')

    placeSofa(session)

    expect(session.heldAssetHashes()).toEqual(new Set([SOFA]))
  })

  it('holds the hash of an asset that the open transaction removed', () => {
    const session = sofaSession()
    session.beginTransaction('Remove the sofa')

    removeSofa(session)

    expect(session.heldAssetHashes()).toEqual(new Set([SOFA]))
  })

  it('drops the hash of an undone step that was forgotten', () => {
    const session = emptyFloorSession()
    placeSofa(session)
    session.undo()

    session.forgetUndone()

    expect(session.heldAssetHashes()).toEqual(new Set())
  })

  it('drops the hash once the history limit has dropped each step that held it', () => {
    const session = emptyFloorSession()
    placeSofa(session)
    removeSofa(session)

    renameRepeatedly(session, DEFAULT_MAX_HISTORY - 1)
    expect(session.heldAssetHashes()).toEqual(new Set([SOFA]))

    session.dispatch(renameProject('One edit more'))
    expect(session.heldAssetHashes()).toEqual(new Set())
  })
})
