import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RecoveryCopy } from '../../session'
import { FailedOpenDialog, type FailedOpenDetails } from './failed-open-dialog'
import { recoveryCopyLine } from './recovery-copy-text'

afterEach(cleanup)

const DETAILS: FailedOpenDetails = {
  error: 'The document breaks the format rules at 1 place.',
  faults: [{ path: '/paint/3/patternId', message: 'The field is not defined for a solid color.' }],
  formatVersion: 17,
  build: '0.3.0',
  removedPaths: [],
}

const PASSING: RecoveryCopy = {
  path: '.house-autosave/snapshot-1764000000000.json',
  kind: 'rolling-snapshot',
  keptAt: '2026-11-24T16:00:00.000Z',
  digest: 'aaa',
  verdict: { opens: true },
}

const INTRODUCTION =
  'Vernacular keeps these copies of the project. A copy that opens becomes a new project, and the stored files stay unchanged.'

const FAILING: RecoveryCopy = {
  path: '.house-backups/unreadable-previous-v0-bbb.json',
  kind: 'unreadable-previous',
  keptAt: '2026-11-20T08:30:00.000Z',
  digest: 'bbb',
  verdict: { opens: false, reason: 'unreadable' },
}

const FOREIGN_FILE: RecoveryCopy = {
  path: '.house-backups/notes copy.json',
  kind: 'other',
  keptAt: '2026-11-22T12:00:00.000Z',
  digest: 'ccc',
  verdict: { opens: true },
}

function renderDialog(
  props: Partial<Parameters<typeof FailedOpenDialog>[0]> = {},
  copies: readonly RecoveryCopy[] = [PASSING, FAILING],
) {
  const onOpenRecoveryCopy = vi.fn()
  const dialogOf = (changes: typeof props) => (
    <FailedOpenDialog
      cause="format-rules"
      details={DETAILS}
      onClose={vi.fn()}
      recoveryCopies={{ state: 'listed', copies }}
      onOpenRecoveryCopy={onOpenRecoveryCopy}
      {...props}
      {...changes}
    />
  )
  const { rerender } = render(dialogOf({}))
  return {
    user: userEvent.setup(),
    dialog: screen.getByRole('alertdialog'),
    onOpenRecoveryCopy,
    show: (changes: typeof props) => rerender(dialogOf(changes)),
  }
}

function itemsOf(dialog: HTMLElement): HTMLElement[] {
  return within(dialog).getAllByRole('listitem')
}

describe('the recovery copies in the failed-open dialog', () => {
  it('lists the copies in the order given under a heading', () => {
    const { dialog } = renderDialog({}, [FAILING, PASSING])

    expect(within(dialog).getByRole('heading', { name: 'Recovery copies' })).toBeVisible()
    expect(within(dialog).getByText(INTRODUCTION)).toBeVisible()
    const items = itemsOf(dialog)
    expect(items).toHaveLength(2)
    expect(items[0]?.textContent).toMatch(new RegExp(`^${escaped(recoveryCopyLine(FAILING))}`))
    expect(items[1]?.textContent).toMatch(new RegExp(`^${escaped(recoveryCopyLine(PASSING))}`))
  })

  it('names the section of the copies by its heading', () => {
    const { dialog } = renderDialog()

    expect(within(dialog).getByRole('region', { name: 'Recovery copies' })).toBeVisible()
  })

  it('offers "Open as a new project" only on a copy that opens', () => {
    const { dialog } = renderDialog()
    const [passing, failing] = itemsOf(dialog)

    const button = within(passing!).getByRole('button', { name: 'Open as a new project' })
    expect(button).toHaveAccessibleDescription(expect.stringContaining(recoveryCopyLine(PASSING)))
    expect(within(failing!).getByText('This copy does not open.')).toBeVisible()
    expect(within(failing!).queryByRole('button')).toBeNull()
  })

  it('calls onOpenRecoveryCopy with the chosen copy', async () => {
    const { user, dialog, onOpenRecoveryCopy } = renderDialog()

    await user.click(within(dialog).getByRole('button', { name: 'Open as a new project' }))

    expect(onOpenRecoveryCopy).toHaveBeenCalledExactlyOnceWith(PASSING)
  })

  it('keeps the focus on Close when the dialog opens', () => {
    const { dialog } = renderDialog()

    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('moves the focus to Close when the open control that had it leaves for a new read', () => {
    const { dialog, show } = renderDialog()
    const open = within(dialog).getByRole('button', { name: 'Open as a new project' })
    act(() => open.focus())
    expect(open).toHaveFocus()

    show({ recoveryCopies: { state: 'reading' } })

    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('keeps the focus on another control when the copies change to a new read', () => {
    const { dialog, show } = renderDialog({ onExport: vi.fn() })
    const exportButton = within(dialog).getByRole('button', { name: 'Export' })
    act(() => exportButton.focus())

    show({ recoveryCopies: { state: 'reading' } })

    expect(exportButton).toHaveFocus()
  })

  it('describes each open control by its own line, even for a file name with a space', () => {
    const { dialog } = renderDialog({}, [PASSING, FOREIGN_FILE])
    const [first, second] = itemsOf(dialog)

    expect(
      within(first!).getByRole('button', { name: 'Open as a new project' }),
    ).toHaveAccessibleDescription(recoveryCopyLine(PASSING))
    expect(
      within(second!).getByRole('button', { name: 'Open as a new project' }),
    ).toHaveAccessibleDescription(recoveryCopyLine(FOREIGN_FILE))
  })

  it('shows no "Open as a new project" without a handler', () => {
    const { dialog } = renderDialog({ onOpenRecoveryCopy: undefined })

    expect(within(dialog).getByText(recoveryCopyLine(PASSING), { exact: false })).toBeVisible()
    expect(within(dialog).queryByRole('button', { name: 'Open as a new project' })).toBeNull()
  })

  it('says that the copies are being read', () => {
    const { dialog } = renderDialog({ recoveryCopies: { state: 'reading' } })

    expect(within(dialog).getByRole('heading', { name: 'Recovery copies' })).toBeVisible()
    expect(within(dialog).getByText('Reading the recovery copies.')).toBeVisible()
    expect(within(dialog).queryByText(INTRODUCTION)).toBeNull()
    expect(within(dialog).queryByRole('list')).toBeNull()
  })

  it('announces the reading and the failed text in one status that stays', () => {
    const { show } = renderDialog({ recoveryCopies: { state: 'reading' } })
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Reading the recovery copies.')

    show({ recoveryCopies: { state: 'failed' } })

    expect(screen.getByRole('status')).toBe(status)
    expect(status).toHaveTextContent('The recovery copies could not be read.')
  })

  it('says that the copies could not be read and keeps the other controls', async () => {
    const onClose = vi.fn()
    const onExport = vi.fn()
    const { user, dialog } = renderDialog({
      recoveryCopies: { state: 'failed' },
      onClose,
      onExport,
    })

    expect(within(dialog).getByRole('heading', { name: 'Recovery copies' })).toBeVisible()
    expect(within(dialog).getByText('The recovery copies could not be read.')).toBeVisible()
    expect(within(dialog).queryByText(INTRODUCTION)).toBeNull()
    expect(within(dialog).queryByRole('list')).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: 'Export' }))
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(onExport).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('disables every open control while an open runs', () => {
    const { dialog } = renderDialog({ recoveryCopyBusy: true }, [PASSING, FOREIGN_FILE])

    const buttons = within(dialog).getAllByRole('button', { name: 'Open as a new project' })
    expect(buttons).toHaveLength(2)
    for (const button of buttons) expect(button).toBeDisabled()
  })

  it.each([
    ['absent', undefined],
    ['empty', { state: 'listed', copies: [] } as const],
  ])('shows no section when recoveryCopies is %s', (_label, recoveryCopies) => {
    const { dialog } = renderDialog({ recoveryCopies })

    expect(within(dialog).queryByRole('heading', { name: 'Recovery copies' })).toBeNull()
  })
})

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
