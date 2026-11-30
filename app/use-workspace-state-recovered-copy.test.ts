import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook, act, cleanup, waitFor } from '@testing-library/react'
import { NotificationProvider } from '../editor/design-system'
import type { DocumentHandle } from '../session'
import { autosaveFolderOf } from '../session/handle/handle-refused-snapshots-test-kit'
import {
  createTestPorts,
  openOrThrow,
  workspaceRequest,
  type TestPorts,
} from '../session/handle/handle-test-kit'
import { namedProject, projectWithWalls, workspaceProps } from './app-test-support'
import { useWorkspaceState } from './use-workspace-state'

const PROJECT_ID = 'current'

/** Every handle that a case opened, closed after it. */
const handles: DocumentHandle[] = []

afterEach(async () => {
  cleanup()
  await act(async () => {
    await Promise.all(handles.splice(0).map((handle) => handle.close()))
  })
  vi.restoreAllMocks()
})

async function recoveredNames(ports: TestPorts): Promise<string[]> {
  const names = await ports.root.list(autosaveFolderOf(PROJECT_ID))
  return names.filter((name) => name.startsWith('recovered-'))
}

/**
 * Opens a stored project that holds a crash copy and its set-aside recovered copy, and renders the
 * workspace state until the recovery prompt is offered.
 */
async function offeredRecovery() {
  const ports = createTestPorts()
  await ports.workspace.save(PROJECT_ID, namedProject('Drafthouse'))
  const snapshots = ports.workspace.snapshots(PROJECT_ID)
  await snapshots.writeSnapshot(projectWithWalls('Recovered', 1))
  await snapshots.setAsideRecoveredCopy()
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  handles.push(handle)
  const props = workspaceProps(handle)
  const { result } = renderHook(() => useWorkspaceState(props), {
    wrapper: NotificationProvider,
  })
  await waitFor(() => expect(result.current.recovery).not.toBeNull())
  return { ports, handle, result }
}

type OfferedRecovery = Awaited<ReturnType<typeof offeredRecovery>>

async function answerDiscard({ result }: OfferedRecovery, confirmed: boolean): Promise<void> {
  await act(async () => {
    void result.current.recovery?.onDiscard()
  })
  await act(async () => {
    result.current.resolveDiscard(confirmed)
  })
}

describe('useWorkspaceState discard of a set-aside recovered copy', () => {
  it('discard removes the recovered copy before it prunes the snapshots', async () => {
    const offered = await offeredRecovery()
    const discard = vi.spyOn(offered.handle.snapshots, 'discardRecoveredCopy')

    await answerDiscard(offered, true)

    await waitFor(() => expect(offered.result.current.recovery).toBeNull())
    expect(discard).toHaveBeenCalledOnce()
    expect(await recoveredNames(offered.ports)).toEqual([])
  })

  it('a discard whose removal rejects keeps the prompt and logs the error', async () => {
    const offered = await offeredRecovery()
    vi.spyOn(offered.handle.snapshots, 'discardRecoveredCopy').mockRejectedValue(
      new Error('the file cannot be removed'),
    )
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await answerDiscard(offered, true)

    await waitFor(() =>
      expect(consoleError.mock.calls.map(([message]) => message)).toContain(
        'discard snapshots failed',
      ),
    )
    expect(offered.result.current.recovery).not.toBeNull()
  })

  it('a discard whose prune rejects after the removal keeps the prompt and logs the error', async () => {
    const offered = await offeredRecovery()
    const failure = new Error('the snapshots cannot be pruned')
    const remove = offered.ports.root.removeFile.bind(offered.ports.root)
    offered.ports.root.removeFile = (path) =>
      path.includes('/snapshot-') ? Promise.reject(failure) : remove(path)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await answerDiscard(offered, true)

    await waitFor(() =>
      expect(consoleError).toHaveBeenCalledWith('discard snapshots failed', failure),
    )
    expect(await recoveredNames(offered.ports)).toEqual([])
    expect(offered.result.current.recovery).not.toBeNull()
  })

  it('a declined discard keeps the recovered copy', async () => {
    const offered = await offeredRecovery()

    await answerDiscard(offered, false)

    expect(await recoveredNames(offered.ports)).toHaveLength(1)
    expect(offered.result.current.recovery).not.toBeNull()
  })
})
