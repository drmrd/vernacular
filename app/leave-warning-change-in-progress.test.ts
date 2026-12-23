import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { renameProject } from '../core'
import type { DocumentHandle } from '../session'
import { createTestPorts, openOrThrow, workspaceRequest } from '../session/handle/handle-test-kit'
import { createInitialProject } from './create-initial-project'
import { leaveIsPrevented } from './leave-test-support'
import { useLeaveWarningGuard } from './use-before-unload-guard'

let handle: DocumentHandle

beforeEach(async () => {
  const request = { ...workspaceRequest('current'), create: createInitialProject }
  handle = await openOrThrow(createTestPorts({ durable: true }), request)
  renderHook(() => {
    useLeaveWarningGuard(handle)
  })
})

afterEach(async () => {
  cleanup()
  await handle.close()
})

/** Shows a new name in the project, as a typed measure or a drag shows its value. */
function beginRename(name: string) {
  const change = handle.session.beginTransaction('Rename the project')
  act(() => {
    change.replace([renameProject(name)])
  })
  return change
}

describe('the leave warning during a change in progress', () => {
  it('asks before the page is left with a value that the plan shows and no save writes', () => {
    expect(leaveIsPrevented()).toBe(false)

    const change = beginRename('Typed and not committed')

    expect(handle.session.getProject().meta.name).toBe('Typed and not committed')
    expect(leaveIsPrevented()).toBe(true)
    expect(change.isOpen()).toBe(true)
  })

  it('does not ask after the change is taken back', () => {
    const change = beginRename('Typed and taken back')

    act(() => change.discard())

    expect(leaveIsPrevented()).toBe(false)
  })

  it('does not ask after the end of a change that came back to where it began', () => {
    const firstName = handle.session.getProject().meta.name
    const change = beginRename('Passed through')

    act(() => {
      change.replace([renameProject(firstName)])
      change.commit()
    })

    expect(leaveIsPrevented()).toBe(false)
  })

  it('asks until the committed change is stored', async () => {
    const change = beginRename('Committed')

    act(() => {
      change.commit()
    })
    expect(leaveIsPrevented()).toBe(true)
    await act(async () => {
      await handle.save()
    })

    expect(leaveIsPrevented()).toBe(false)
  })

  it('does not ask for a project that is no longer on the screen', () => {
    beginRename('Typed and not committed')

    cleanup()

    expect(leaveIsPrevented()).toBe(false)
  })
})
