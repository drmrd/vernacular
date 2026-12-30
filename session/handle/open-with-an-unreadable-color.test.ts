import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { surfaceKey } from '../../core'
import type { Project } from '../../core'
import { PAINTED_SURFACE } from '../../core/commands/testing/extensions-fixture'
import { schemaFixture } from '../../core/commands/testing/schema-fixture'
import { placeProject } from '../../tests/session/rule-breaking-document-test-support'
import type { DocumentHandle, HandleNotice } from './handle-types'
import {
  createTestPorts,
  openOrThrow,
  rename,
  storedProject,
  workspaceRequest,
  type TestPorts,
} from './handle-test-kit'

const PROJECT_ID = 'a'
const UNREADABLE_HEX = 'tan'
const PAINTED_KEY = surfaceKey(PAINTED_SURFACE)

function projectWithAnUnreadableColor(): Project {
  const project = schemaFixture()
  const finish = project.paint?.[PAINTED_KEY]
  if (finish?.kind !== 'solid') throw new Error('the fixture has a solid finish')
  finish.color = { ...finish.color, srgbHex: UNREADABLE_HEX }
  return project
}

async function openStored(): Promise<{ ports: TestPorts; handle: DocumentHandle }> {
  const ports = createTestPorts()
  await placeProject(ports, PROJECT_ID, projectWithAnUnreadableColor())
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  return { ports, handle }
}

function storedHexOf(project: Project): string | undefined {
  const finish = project.paint?.[PAINTED_KEY]
  return finish?.kind === 'solid' ? finish.color.srgbHex : undefined
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('opening a project with a finish color that cannot be read', () => {
  it('says that the project breaks a rule and keeps the stored text', async () => {
    const { handle } = await openStored()
    const notices: HandleNotice[] = []
    handle.onNotice((notice) => notices.push(notice))

    expect(notices).toEqual(['breaks-rules'])
    expect(handle.ruleBreaks.map(({ rule }) => rule)).toEqual(['paint/readable-color'])
    expect(storedHexOf(handle.session.getProject())).toBe(UNREADABLE_HEX)
  })

  it('stores the text unchanged on the next save', async () => {
    const { ports, handle } = await openStored()

    rename(handle, 'Renamed')
    await handle.flush()

    const saved = await storedProject(ports.workspace, PROJECT_ID)
    expect(saved.meta.name).toBe('Renamed')
    expect(storedHexOf(saved)).toBe(UNREADABLE_HEX)
  })
})
