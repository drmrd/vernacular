import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addWall } from '../../core'
import type { Floor } from '../../core'
import {
  SHARED_FLOOR_ID,
  groundStory,
  planFileBytes,
  projectWithFloors,
  upperStory,
} from '../../core/model/shared-floor-id-test-support'
import type { DocumentHandle, HandleNotice } from './handle-types'
import {
  createTestPorts,
  openOrThrow,
  placeDocument,
  storedProject,
  workspaceRequest,
  type TestPorts,
} from './handle-test-kit'

const PROJECT_ID = 'a'

function noticesOf(handle: DocumentHandle): HandleNotice[] {
  const notices: HandleNotice[] = []
  handle.onNotice((notice) => notices.push(notice))
  return notices
}

async function openEditedFile(): Promise<{ ports: TestPorts; handle: DocumentHandle }> {
  const ports = createTestPorts()
  const project = projectWithFloors(groundStory(), upperStory())
  await placeDocument(ports, PROJECT_ID, planFileBytes(project))
  return { ports, handle: await openOrThrow(ports, workspaceRequest(PROJECT_ID)) }
}

function drawGroundWall(handle: DocumentHandle): void {
  handle.session.dispatch(addWall(SHARED_FLOOR_ID, { x: 0, y: 2000 }, { x: 4000, y: 2000 }))
}

function expectBothStories(floors: readonly Floor[]): void {
  const [ground, upper] = floors
  expect(ground?.walls).toHaveLength(groundStory().walls.length + 1)
  expect(upper).toEqual({ ...upperStory(), id: upper?.id })
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('opening a plan file whose floors share an id', () => {
  it('keeps the upper story, on screen and stored, when a wall is drawn below it', async () => {
    const { ports, handle } = await openEditedFile()

    drawGroundWall(handle)
    await handle.save()

    expectBothStories(handle.session.getProject().floors)
    expectBothStories((await storedProject(ports.workspace, PROJECT_ID)).floors)
  })

  it('says that a floor got a new id, and says no more once that is saved', async () => {
    const { ports, handle } = await openEditedFile()

    expect(noticesOf(handle)).toEqual(['floor-id-replaced'])

    drawGroundWall(handle)
    await handle.save()
    await handle.close()
    const reopened = await openOrThrow(ports, workspaceRequest(PROJECT_ID))

    expect(noticesOf(reopened)).toEqual([])
  })
})
