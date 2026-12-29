import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Fragment, StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BannerRegion, NotificationProvider } from '../editor/design-system'
import type { DocumentHandle } from '../session'
import { failSnapshotWrites } from '../session/handle/failed-snapshot-test-kit'
import { PROJECT_ID, openProject } from '../session/handle/handle-refused-snapshots-test-kit'
import {
  createTestPorts,
  failSaves,
  placeDocument,
  rename,
} from '../session/handle/handle-test-kit'
import { currentBytes } from '../tests/storage/conformance/conformance-documents'
import { RECOVERY_COPY_SENTENCE } from './recovery-copy-notice-test-support'
import { RECOVERY_COPY_NOT_WRITTEN, useRecoveryCopyNotice } from './use-recovery-copy-notice'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Durable ports with one stored project, and a handle on it. */
async function openStored() {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  const handle = await openProject(ports)
  return { ports, handle }
}

/** Renames the project to `name` and saves it, as a user does who edits and chooses Save. */
async function editAndSave(handle: DocumentHandle, name: string): Promise<void> {
  await act(async () => {
    rename(handle, name)
    await handle.save()
  })
}

/** A handle whose last save worked and has no recovery copy. */
async function openWithoutRecoveryCopy() {
  const opened = await openStored()
  const failing = failSnapshotWrites(opened.ports)
  await editAndSave(opened.handle, 'Saved without a recovery copy')
  return { ...opened, failing }
}

function Notice({ handle }: { readonly handle: DocumentHandle | null }) {
  useRecoveryCopyNotice(handle)
  return <BannerRegion />
}

const dismissTheBanner = () =>
  userEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))

/** Asserts that one banner shows, and that it says that the recovery copy was not written. */
function expectTheBanner(): void {
  expect(within(screen.getByRole('alert')).getByText(RECOVERY_COPY_SENTENCE)).toBeInTheDocument()
}

function expectNoBanner(): void {
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
}

const MODES = [
  ['outside StrictMode', Fragment],
  ['under StrictMode', StrictMode],
] as const

describe.each(MODES)('useRecoveryCopyNotice %s', (_name, wrapper) => {
  function renderNotice(handle: DocumentHandle | null) {
    const inProvider = (each: DocumentHandle | null) => (
      <NotificationProvider>
        <Notice handle={each} />
      </NotificationProvider>
    )
    const { rerender } = render(inProvider(handle), { wrapper })
    return { show: (each: DocumentHandle | null) => rerender(inProvider(each)) }
  }

  /** The notice over a handle that then saves without a recovery copy. */
  async function renderAndSaveWithoutRecoveryCopy() {
    const opened = await openStored()
    const view = renderNotice(opened.handle)
    const failing = failSnapshotWrites(opened.ports)
    await editAndSave(opened.handle, 'Saved without a recovery copy')
    return { ...opened, ...view, failing }
  }

  it('raises one banner with a dismiss control, however many saves have no recovery copy', async () => {
    const { handle } = await renderAndSaveWithoutRecoveryCopy()

    await editAndSave(handle, 'The second save')
    await editAndSave(handle, 'The third save')

    expectTheBanner()
    expect(screen.getByRole('button', { name: 'Dismiss notification' })).toBeInTheDocument()
    expect(RECOVERY_COPY_NOT_WRITTEN).toBe(RECOVERY_COPY_SENTENCE)
  })

  it('stays dismissed at the next save without a recovery copy', async () => {
    const { handle } = await renderAndSaveWithoutRecoveryCopy()
    await dismissTheBanner()

    await editAndSave(handle, 'The next save')

    expectNoBanner()
  })

  it('returns after a dismissal when a snapshot has worked and a later one fails', async () => {
    const { ports, handle, failing } = await renderAndSaveWithoutRecoveryCopy()
    await dismissTheBanner()
    failing.stop()
    await editAndSave(handle, 'Written with its recovery copy')
    expectNoBanner()

    failSnapshotWrites(ports)
    await editAndSave(handle, 'Without a recovery copy again')

    expectTheBanner()
  })

  it('goes when a later snapshot is written', async () => {
    const { handle, failing } = await renderAndSaveWithoutRecoveryCopy()
    expectTheBanner()
    failing.stop()

    await editAndSave(handle, 'Written with its recovery copy')

    expectNoBanner()
  })

  it('goes when a project with its recovery copy replaces the open one, and hears the old one no more', async () => {
    const old = await renderAndSaveWithoutRecoveryCopy()
    const next = await openStored()
    expectTheBanner()

    old.show(next.handle)
    expectNoBanner()
    old.failing.stop()
    await editAndSave(old.handle, 'Written with its recovery copy')
    failSnapshotWrites(old.ports)
    await editAndSave(old.handle, 'Without a recovery copy again')

    expectNoBanner()
  })

  it('goes when no project is open', async () => {
    const { show } = await renderAndSaveWithoutRecoveryCopy()
    expectTheBanner()

    show(null)

    expectNoBanner()
  })

  it('shows for a project that lacks its recovery copy when the notice mounts', async () => {
    const { handle } = await openWithoutRecoveryCopy()

    renderNotice(handle)

    expectTheBanner()
  })

  it('raises nothing when the snapshot and the save both fail', async () => {
    const { ports, handle } = await openStored()
    renderNotice(handle)
    failSnapshotWrites(ports)
    failSaves(ports.workspace)

    await editAndSave(handle, 'Stored nowhere')

    expectNoBanner()
  })
})
