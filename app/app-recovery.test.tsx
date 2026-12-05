import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, cleanup, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { timeText } from '../editor/projects/card-text'
import { reconcileIndex } from '../session'
import { currentBytes } from '../tests/storage/conformance/conformance-documents'
import { autosaveFolderOf } from '../session/handle/handle-refused-snapshots-test-kit'
import {
  createTestPorts,
  storedProject,
  wrapSnapshots,
  type TestPorts,
} from '../session/handle/handle-test-kit'
import {
  START_ID,
  expectOpenProject,
  lockedIds,
  plantProject,
  projectWithWalls,
  renderApp,
  settleForAWhile,
  stubCapableStorage,
  usedLast,
} from './app-test-support'

const CURRENT_NAME = 'Current'
const RECOVERED_NAME = 'Recovered'
const OTHER_ID = 'other'
const RECOVERED_AT = '2026-11-24T16:00:00.000Z'
const PROMPT_WITHOUT_TIME =
  'Unsaved changes were recovered. Restore replaces the document you have open.'
// A name in the shape of a snapshot whose number is past the range of a date.
const SNAPSHOT_PAST_ANY_DATE = 'snapshot-99999999999999999999.json'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Ports with the start project stored, and a recovered copy of it in the snapshots of `id`. */
async function portsWithRecoveredWork(id: string = START_ID): Promise<TestPorts> {
  const ports = createTestPorts({ durable: true })
  await plantProject(ports, START_ID, CURRENT_NAME)
  await ports.workspace.snapshots(id).writeSnapshot(projectWithWalls(RECOVERED_NAME, 1))
  return ports
}

describe('The recovery prompt of the application', () => {
  it('says how old the recovered copy is, from the time of its newest snapshot', async () => {
    stubCapableStorage()
    const ports = createTestPorts({ durable: true })
    await plantProject(ports, START_ID, CURRENT_NAME)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(RECOVERED_AT))
    await ports.workspace.snapshots(START_ID).writeSnapshot(projectWithWalls(RECOVERED_NAME, 1))
    vi.useRealTimers()

    renderApp(ports)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      `Unsaved changes from ${timeText(RECOVERED_AT)} were recovered. Restore replaces the document you have open.`,
    )
  })

  it('offers a recovery prompt that restores recovered work into the session', async () => {
    stubCapableStorage()
    renderApp(await portsWithRecoveredWork())

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/recovered/i)

    await userEvent.click(within(alert).getByRole('button', { name: /restore/i }))

    await expectOpenProject(RECOVERED_NAME)
  })

  it('discards recovered work and dismisses the prompt when Discard is clicked', async () => {
    stubCapableStorage()
    const ports = await portsWithRecoveredWork()
    renderApp(ports)

    // Discard deletes the recovered copy, so it asks first, through the confirmation dialog.
    const alert = await screen.findByRole('alert')
    await userEvent.click(within(alert).getByRole('button', { name: /delete recovered copy/i }))
    const dialog = await screen.findByRole('alertdialog')

    // It deletes the recovered copy, not the changes in the open document.
    expect(dialog).toHaveTextContent(/delete the recovered copy of current\?/i)
    expect(dialog).not.toHaveTextContent(/discard unsaved changes/i)

    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete recovered copy' }))

    await waitFor(async () =>
      expect(await ports.workspace.snapshots(START_ID).isRecoverable()).toBe(false),
    )
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })
})

describe('The recovery prompt when the time of the recovered copy cannot be read', () => {
  it('still shows the prompt, without a time, when reading the time fails', async () => {
    stubCapableStorage()
    const ports = await portsWithRecoveredWork()
    const realSnapshots = ports.workspace.snapshots.bind(ports.workspace)
    ports.workspace.snapshots = (id) =>
      wrapSnapshots(realSnapshots(id), {
        newestSnapshotTime: () => Promise.reject(new Error('the time cannot be read')),
      })

    renderApp(ports)

    expect(await screen.findByRole('alert')).toHaveTextContent(PROMPT_WITHOUT_TIME)
  })

  it('still shows the prompt, without a time, when a snapshot name holds a number past any date', async () => {
    stubCapableStorage()
    const ports = await portsWithRecoveredWork()
    await ports.root.writeFile(
      `${autosaveFolderOf(START_ID)}/${SNAPSHOT_PAST_ANY_DATE}`,
      currentBytes(),
    )

    renderApp(ports)

    expect(await screen.findByRole('alert')).toHaveTextContent(PROMPT_WITHOUT_TIME)
  })
})

/** Restores the recovered copy through the prompt, and lets the work that follows settle. */
async function restoreAndSettle(ports: TestPorts): Promise<void> {
  stubCapableStorage()
  renderApp(ports)
  const alert = await screen.findByRole('alert')
  await userEvent.click(within(alert).getByRole('button', { name: /restore/i }))
  await expectOpenProject(RECOVERED_NAME)
  await settleForAWhile()
}

describe('The application after the recovered copy was restored', () => {
  it('shows no recovery prompt, now or later', async () => {
    await restoreAndSettle(await portsWithRecoveredWork())

    expect(screen.queryByRole('button', { name: /restore/i })).not.toBeInTheDocument()
  })

  it('keeps the lock on the project that was restored', async () => {
    const ports = await portsWithRecoveredWork()

    await restoreAndSettle(ports)

    expect(lockedIds(ports)).toEqual([START_ID])
  })

  it('stores the restored document', async () => {
    const ports = await portsWithRecoveredWork()

    await restoreAndSettle(ports)

    const stored = await storedProject(ports.workspace, START_ID)
    expect(stored.meta.name).toBe(RECOVERED_NAME)
  })
})

describe('No recovery prompt', () => {
  it('shows no recovery prompt when nothing is recoverable', async () => {
    stubCapableStorage()
    const ports = createTestPorts({ durable: true })
    await plantProject(ports, START_ID, CURRENT_NAME)

    renderApp(ports)

    // The stored project of these ports is open, so the answer came from its snapshots.
    await expectOpenProject(CURRENT_NAME)
    await settleForAWhile()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('offers no recovery for a project whose snapshots belong to another id', async () => {
    stubCapableStorage()
    const ports = await portsWithRecoveredWork(OTHER_ID)
    await reconcileIndex(ports)
    await usedLast(ports, START_ID)

    renderApp(ports)

    await expectOpenProject(CURRENT_NAME)
    await settleForAWhile()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
