import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  FailedOpenDialog,
  type FailedOpenDetails,
  type FailedOpenDialogProps,
} from './failed-open-dialog'

const DID_NOT_ANSWER = 'The storage did not answer.'
const KEPT_UNCHANGED = 'The stored file is kept unchanged.'
const RELOAD_ADVICE = 'Reload the page to try again.'
const EXPORT_SENTENCE = 'You can export a copy from the Projects page.'

const DETAILS: FailedOpenDetails = {
  error: 'The request to the storage timed out.',
  faults: [],
  build: '0.3.0',
  removedPaths: [],
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** Renders the dialog for a stored project whose storage did not answer, with every handler. */
function renderUnansweredDialog() {
  const props: FailedOpenDialogProps = {
    cause: 'storage-unavailable',
    details: DETAILS,
    onClose: vi.fn(),
    onExport: vi.fn(),
    onTryAgain: vi.fn(),
  }
  render(<FailedOpenDialog {...props} />)
  return { user: userEvent.setup(), dialog: screen.getByRole('alertdialog') }
}

describe('the failed-open dialog for a storage that did not answer', () => {
  it('advises a reload of the page and not an export from the Projects page', () => {
    const { dialog } = renderUnansweredDialog()

    for (const sentence of [DID_NOT_ANSWER, KEPT_UNCHANGED, RELOAD_ADVICE]) {
      expect(dialog).toHaveAccessibleDescription(expect.stringContaining(sentence))
    }
    expect(dialog).not.toHaveTextContent(EXPORT_SENTENCE)
  })

  it('offers only Close and "Reload page", which reloads the page', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const { user } = renderUnansweredDialog()

    const names = screen.getAllByRole('button').map((button) => button.textContent)
    expect([...names].sort()).toEqual(['Close', 'Reload page'])
    await user.click(screen.getByRole('button', { name: 'Reload page' }))

    expect(reload).toHaveBeenCalledOnce()
  })
})
