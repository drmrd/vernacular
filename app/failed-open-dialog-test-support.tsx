import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect } from 'vitest'
import { encodeDocument, type AssetReference } from '../core'
import { reconcileIndex } from '../session'
import {
  PROJECT_ID,
  mixedPaintBytes,
  placeInWorkspace,
  soundBytes,
} from '../session/flows/open-failed-test-kit'
import type { TestPorts } from '../session/handle/handle-test-kit'
import { projectReferring } from '../storage/zip/zip-test-kit'
import {
  FAILED_ID,
  filesUnder,
  plantFailedProject,
  renderAppAt,
  usedLast,
  type RenderedApp,
} from './app-test-support'
import { FIRST_ID, PROJECTS_ADDRESS, durablePortsWith } from './history-navigation-test-support'
import { findTheCardThatDidNotOpen } from './projects-screen-test-support'

/** Test support: the set-up and the steps that the tests of the failed-open dialog on the page share. */

/** The title of the dialog for a project that is stored. */
export const STORED_TITLE = 'This project did not open.'

/** The title of the dialog for a file that was chosen or dropped. */
export const FILE_TITLE = 'This file did not open.'

/** The title of the dialog that asks how to open the repaired project. */
export const CHOICE_TITLE = 'Open the repaired project'

/** The cause that the dialog gives for the stored project that a newer build wrote. */
export const NEWER_VERSION_CAUSE = 'A newer version of Vernacular made this project.'

/** The sentence of the repair that removes the extra data of two paint entries. */
export const PAINT_REPAIR_SENTENCE = 'It removes the extra data from 2 paint entries.'

/** Waits for the failed-open dialog with the title `title`, in `container` when one is given. */
export function findTheFailedOpenDialog(
  title = STORED_TITLE,
  container?: HTMLElement,
): Promise<HTMLElement> {
  return within(container ?? document.body).findByRole('alertdialog', { name: title })
}

/** Waits for the dialog that asks how to open the repaired project. */
export function findTheChoiceDialog(): Promise<HTMLElement> {
  return screen.findByRole('alertdialog', { name: CHOICE_TITLE })
}

/** Clicks the button named `name` inside `dialog`. */
export async function clickInTheDialog(dialog: HTMLElement, name: string): Promise<void> {
  await userEvent.click(within(dialog).getByRole('button', { name }))
}

/** Where the dialog to close shows and what its title is; the page and the stored title by default. */
export interface CloseTheDialogOptions {
  readonly container?: HTMLElement
  readonly title?: string
}

/**
 * Waits for the failed-open dialog of `container` or of the page, presses Close, and waits until no
 * dialog shows in `container` or, without one, in the page.
 */
export async function closeTheDialog(options: CloseTheDialogOptions = {}): Promise<void> {
  const { container, title = STORED_TITLE } = options
  await clickInTheDialog(await findTheFailedOpenDialog(title, container), 'Close')
  const scope = within(container ?? document.body)
  await waitFor(() => expect(scope.queryByRole('alertdialog')).not.toBeInTheDocument())
}

/** Durable ports with an ordinary project and a project that a newer build wrote, used last. */
export async function portsWhoseLatestProjectDoesNotOpen(): Promise<TestPorts> {
  const ports = await durablePortsWith(FIRST_ID)
  await plantFailedProject(ports)
  await reconcileIndex(ports)
  await usedLast(ports, FAILED_ID)
  return ports
}

/**
 * Durable ports whose only project is stored as `bytes`, which by default break the format rules in
 * a way that a repair can fix. The index holds its record.
 */
export async function portsWithARepairableProject(
  bytes: Uint8Array = mixedPaintBytes(),
): Promise<TestPorts> {
  const ports = await durablePortsWith()
  await placeInWorkspace(ports, bytes)
  await reconcileIndex(ports)
  await usedLast(ports, PROJECT_ID)
  return ports
}

/** The files below the directory of the repairable project, to compare before and after. */
export function filesOfTheRepairableProject(ports: TestPorts): Promise<Map<string, string>> {
  return filesUnder(ports.root, PROJECT_ID)
}

/** The time in the name of the snapshot: the year 2100, after the time of any backup that a test writes. */
const SNAPSHOT_TIME_MS = 4_102_444_800_000

/** The file of the sound snapshot that `portsWithRecoveryCopies` keeps, with a time after the backup's. */
export const SNAPSHOT_FILE = `.house-autosave/snapshot-${SNAPSHOT_TIME_MS}.json`

/** The file of the backup whose bytes are not JSON that `portsWithRecoveryCopies` keeps. */
export const UNREADABLE_BACKUP_FILE = '.house-backups/unreadable-previous-v0-0123abcd.json'

/**
 * The ports of `portsWithARepairableProject` with two copies of the project: a sound snapshot, kept
 * after the backup, and a backup whose bytes are not JSON.
 */
export async function portsWithRecoveryCopies(): Promise<TestPorts> {
  const ports = await portsWithARepairableProject()
  await ports.root.writeFile(`${PROJECT_ID}/${SNAPSHOT_FILE}`, soundBytes())
  await ports.root.writeFile(
    `${PROJECT_ID}/${UNREADABLE_BACKUP_FILE}`,
    new TextEncoder().encode('this is not json'),
  )
  return ports
}

/** Rewrites the snapshot of `portsWithRecoveryCopies` with bytes that are not JSON and differ from the backup's. */
export function changeTheSnapshot(ports: TestPorts): Promise<void> {
  return ports.root.writeFile(
    `${PROJECT_ID}/${SNAPSHOT_FILE}`,
    new TextEncoder().encode('the snapshot changed, and it is not json either'),
  )
}

/** The length of a content hash in hexadecimal digits. */
const SHA_256_HEX_LENGTH = 64

/** The pack asset that the snapshot of `portsWithACopyLackingAnAsset` places and no pool holds. */
const LACKED_ASSET: AssetReference = {
  scope: 'pack:vernacular-starter@1.0.0',
  contentHash: 'd'.repeat(SHA_256_HEX_LENGTH),
}

/**
 * The ports of `portsWithARepairableProject` with one sound snapshot whose document places a piece of
 * furniture of an asset that no pool holds.
 */
export async function portsWithACopyLackingAnAsset(): Promise<TestPorts> {
  const ports = await portsWithARepairableProject()
  await ports.root.writeFile(
    `${PROJECT_ID}/${SNAPSHOT_FILE}`,
    encodeDocument(projectReferring([LACKED_ASSET]), undefined).bytes,
  )
  return ports
}

/** A promise that settles when the test says so, so that a read of the copies stays open. */
export function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

/** Renders the Projects page, clicks the card that did not open, and waits for the dialog. */
export async function openTheDialogFromTheCard(
  ports: TestPorts,
): Promise<{ readonly dialog: HTMLElement; readonly rendered: RenderedApp }> {
  const rendered = renderAppAt(ports, PROJECTS_ADDRESS)
  await userEvent.click(await findTheCardThatDidNotOpen())
  return { dialog: await findTheFailedOpenDialog(), rendered }
}

/** Clicks "Open with the repair" and waits for the choice dialog. */
export async function openTheChoice(dialog: HTMLElement): Promise<HTMLElement> {
  await clickInTheDialog(dialog, 'Open with the repair')
  return findTheChoiceDialog()
}
