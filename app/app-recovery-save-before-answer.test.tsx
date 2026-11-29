import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createTestPorts } from '../session/handle/handle-test-kit'
import {
  AUTOSAVE_TIMEOUT_MS,
  START_ID,
  expectOpenProject,
  logSaves,
  plantProject,
  projectWithWalls,
  renderApp,
  settleForAWhile,
  stubCapableStorage,
} from './app-test-support'

const RECOVERED_NAME = 'Recovered'
const RESTORE_BUTTON = { name: /restore/i }
/** The save chord under each platform's modifier; the application answers one of the two. */
const SAVE_CHORDS = '{Control>}s{/Control}{Meta>}s{/Meta}'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('A save while the recovery prompt of the application waits', () => {
  it('a save before the answer leaves Restore able to bring back the crash copy', async () => {
    stubCapableStorage()
    const ports = createTestPorts({ durable: true })
    await plantProject(ports, START_ID, 'Current')
    await ports.workspace.snapshots(START_ID).writeSnapshot(projectWithWalls(RECOVERED_NAME, 1))
    const log = logSaves(ports.workspace)
    renderApp(ports)
    await screen.findByRole('button', RESTORE_BUTTON, { timeout: AUTOSAVE_TIMEOUT_MS })

    await userEvent.keyboard(SAVE_CHORDS)
    await waitFor(() => expect(log.saved).toContain(START_ID))
    await settleForAWhile()
    await userEvent.click(screen.getByRole('button', RESTORE_BUTTON))

    await expectOpenProject(RECOVERED_NAME)
  })
})
