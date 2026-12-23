import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { schemaFixture } from '../../core/commands/testing/schema-fixture'
import { FIXTURE_IDS } from '../../core/commands/testing/extensions-fixture'
import {
  NARROW_OPENING_ID,
  OVER_DOOR_ID,
  placeProject,
  ruleBreakingProject,
} from '../../tests/session/rule-breaking-document-test-support'
import { DEFAULT_AUTOSAVE_DELAY_MS } from '../autosave/create-autosave'
import { settle } from '../autosave/save-gate-test-kit'
import type { DocumentHandle, HandleNotice } from './handle-types'
import {
  DOCUMENT_FILE,
  createTestPorts,
  openOrThrow,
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

async function openStored(
  project = ruleBreakingProject(),
): Promise<{ ports: TestPorts; handle: DocumentHandle; bytes: Uint8Array }> {
  const ports = createTestPorts()
  const bytes = await placeProject(ports, PROJECT_ID, project)
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  return { ports, handle, bytes }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('opening a project that breaks rules', () => {
  it('succeeds and keeps on the handle which elements break which rule', async () => {
    const { handle } = await openStored()

    const message = expect.stringMatching(/\S/)
    expect(handle.ruleBreaks).toHaveLength(2)
    expect(handle.ruleBreaks).toEqual(
      expect.arrayContaining([
        {
          rule: 'opening/no-overlap',
          message,
          elements: [
            { kind: 'opening', id: FIXTURE_IDS.mainOpening },
            { kind: 'opening', id: OVER_DOOR_ID },
          ],
        },
        {
          rule: 'opening/minimum-width',
          message,
          elements: [{ kind: 'opening', id: NARROW_OPENING_ID }],
        },
      ]),
    )
  })

  it('raises one breaks-rules notice for all the breaks, for the first listener only', async () => {
    const { handle } = await openStored()

    const first = noticesOf(handle)
    const later = noticesOf(handle)

    expect(first).toEqual(['breaks-rules'])
    expect(later).toEqual([])
  })

  it('keeps the project as it was stored and writes nothing', async () => {
    const { ports, handle, bytes } = await openStored()
    const save = vi.spyOn(ports.workspace, 'save')

    await vi.advanceTimersByTimeAsync(DEFAULT_AUTOSAVE_DELAY_MS)
    await handle.flush()
    await settle()

    expect(handle.ruleBreaks).toHaveLength(2)
    expect(handle.session.getProject()).toEqual(await storedProject(ports.workspace, PROJECT_ID))
    expect(handle.session.canUndo()).toBe(false)
    expect(save).not.toHaveBeenCalled()
    expect(await ports.root.readFile(`${PROJECT_ID}/${DOCUMENT_FILE}`)).toEqual(bytes)
  })

  it('keeps an empty list and raises no notice for a project that breaks none', async () => {
    const { handle } = await openStored(schemaFixture())

    expect(handle.ruleBreaks).toEqual([])
    expect(noticesOf(handle)).toEqual([])
  })
})
