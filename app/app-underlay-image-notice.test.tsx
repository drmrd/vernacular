import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createUnderlay } from '../core'
import type { TestPorts } from '../session/handle/handle-test-kit'
import {
  backToTheProject,
  expectOpenProject,
  findCardLink,
  namedProject,
  settleForAWhile,
} from './app-test-support'
import {
  FIRST_ID,
  SECOND_ID,
  addressOf,
  durablePortsWith,
  nameOf,
  visit,
} from './history-navigation-test-support'
import {
  openFirstProjectOn,
  setUpProjectsScreenTests,
  showThePageOn,
} from './projects-screen-test-support'

const MISSING_IMAGE_TOAST =
  "An underlay image is missing from this project's storage. Load it again from the underlay menu."
const UNREADABLE_IMAGE_TOAST =
  'An underlay image in this project could not be decoded. Load it again from the underlay menu.'
const NOT_STORED = 'sha256-not-stored'
const STORED_BUT_BROKEN = 'sha256-stored-but-broken'
const FIRST_NAME = nameOf(FIRST_ID)

setUpProjectsScreenTests()

const tracingOf = (contentHash: string) =>
  createUnderlay({ image: { scope: 'project', contentHash }, width: 800, height: 600 })

/** Two stored projects. The ground floor of the first traces an image under each of the hashes. */
async function portsThatTrace(...contentHashes: string[]): Promise<TestPorts> {
  const ports = await durablePortsWith(FIRST_ID, SECOND_ID)
  const project = namedProject(FIRST_NAME)
  const floors = project.floors.map((floor) => ({
    ...floor,
    underlays: contentHashes.map(tracingOf),
  }))
  await ports.workspace.save(FIRST_ID, { ...project, floors })
  return ports
}

const waitForNoToast = (message: string) =>
  waitFor(() => expect(screen.queryAllByText(message)).toHaveLength(0))

describe('The notice of an underlay image that cannot show, in the application', () => {
  it('goes away when another project opens', async () => {
    const { bar } = await openFirstProjectOn(await portsThatTrace(NOT_STORED))
    await screen.findByText(MISSING_IMAGE_TOAST)

    await visit(bar, addressOf(SECOND_ID))
    await expectOpenProject(nameOf(SECOND_ID))

    await waitForNoToast(MISSING_IMAGE_TOAST)
  })

  it('shows once after a visit to the Projects page and back', async () => {
    const { bar } = await openFirstProjectOn(await portsThatTrace(NOT_STORED))
    await screen.findByText(MISSING_IMAGE_TOAST)

    await showThePageOn(bar)
    await findCardLink(FIRST_NAME)
    await backToTheProject(FIRST_NAME)
    await expectOpenProject(FIRST_NAME)
    await settleForAWhile()

    expect(screen.getAllByText(MISSING_IMAGE_TOAST)).toHaveLength(1)
  })

  it('goes away for an unreadable image too, which is told beside a missing one', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('bad image')))
    const ports = await portsThatTrace(NOT_STORED, STORED_BUT_BROKEN)
    await ports.root.writeFile(`assets/${STORED_BUT_BROKEN}`, new Uint8Array([1, 2, 3]))
    const { bar } = await openFirstProjectOn(ports)
    await screen.findByText(UNREADABLE_IMAGE_TOAST)
    await screen.findByText(MISSING_IMAGE_TOAST)

    await visit(bar, addressOf(SECOND_ID))
    await expectOpenProject(nameOf(SECOND_ID))

    await waitForNoToast(UNREADABLE_IMAGE_TOAST)
    await waitForNoToast(MISSING_IMAGE_TOAST)
  })
})
