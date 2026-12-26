import { createHash } from 'node:crypto'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { recordingContext } from '../editor/plan/draw-plan-test-fixtures'
import type { TestPorts } from '../session/handle/handle-test-kit'
import { backToTheProject, findTheProjectsPage, settleForAWhile } from './app-test-support'
import { FIRST_ID, nameOf } from './history-navigation-test-support'
import {
  openFirstProject,
  setUpProjectsScreenTests,
  showThePageOn,
} from './projects-screen-test-support'

const IMAGE_BYTES = new Uint8Array([137, 80, 78, 71])
const IMAGE_HASH = createHash('sha256').update(IMAGE_BYTES).digest('hex')
const DECODED_SIZE = { width: 400, height: 300 }
const NOT_STORED_NOTICE =
  'This image could not be stored, so it will be missing after a reload. Free some storage space, then load the image again.'

setUpProjectsScreenTests()

/** A storage with no room for the image, until the returned function frees some. */
function leaveNoRoomForTheImage(ports: TestPorts): () => void {
  let full = true
  const write = ports.root.writeFile.bind(ports.root)
  vi.spyOn(ports.root, 'writeFile').mockImplementation(async (path, bytes) => {
    if (full && Buffer.from(bytes).equals(IMAGE_BYTES)) {
      throw new DOMException('The storage is full.', 'QuotaExceededError')
    }
    await write(path, bytes)
  })
  return () => {
    full = false
  }
}

/** The 2D canvas and the image decoder that jsdom lacks. Gives what the canvas was asked to draw. */
function stubDrawing() {
  const recorder = recordingContext()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    (contextId: string) => (contextId === '2d' ? recorder.ctx : null) as never,
  )
  vi.stubGlobal('createImageBitmap', () => Promise.resolve(DECODED_SIZE))
  return recorder.images
}

// jsdom's Blob carries no arrayBuffer(), so the picked file reads back its own bytes.
function pickedImage(): File {
  const file = new File([IMAGE_BYTES], 'plan.png', { type: 'image/png' })
  Object.defineProperty(file, 'arrayBuffer', {
    value: async () => new Uint8Array(IMAGE_BYTES).buffer,
  })
  return file
}

/** Chooses "Load image" in the Underlay menu and picks the image in the file dialog. */
async function loadTheImage(): Promise<void> {
  const openDialog = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (
    this: HTMLInputElement,
  ) {
    Object.defineProperty(this, 'files', { configurable: true, value: [pickedImage()] })
    fireEvent.change(this)
  })
  await userEvent.click(screen.getByRole('button', { name: 'Underlay' }))
  await userEvent.click(screen.getByRole('menuitem', { name: 'Load image' }))
  openDialog.mockRestore()
}

/** Loads the image while it cannot be stored, then goes to the Projects page and back. */
async function visitTheProjectsPageWithAnUnstoredImage() {
  const drawn = stubDrawing()
  const { ports, bar } = await openFirstProject()
  const freeRoom = leaveNoRoomForTheImage(ports)
  await loadTheImage()
  await screen.findByText(NOT_STORED_NOTICE)
  await waitFor(() => expect(drawn).not.toHaveLength(0))

  await showThePageOn(bar)
  await findTheProjectsPage()
  drawn.length = 0
  freeRoom()
  await backToTheProject(nameOf(FIRST_ID))

  return { ports, drawn }
}

describe('A tracing image that could not be stored, after a visit to the Projects page', () => {
  it('is still drawn on the plan', async () => {
    const { drawn } = await visitTheProjectsPageWithAnUnstoredImage()

    await waitFor(() => expect(drawn).not.toHaveLength(0))
  })

  it('is stored by loading it again, which places no second copy', async () => {
    const { ports } = await visitTheProjectsPageWithAnUnstoredImage()
    const assets = ports.workspace.assets(FIRST_ID)

    await loadTheImage()
    await waitFor(async () => expect(await assets.has(IMAGE_HASH)).toBe(true))
    await settleForAWhile()

    await userEvent.click(screen.getByRole('button', { name: 'Underlay' }))
    expect(screen.getAllByRole('group', { name: /^Underlay \d+$/ })).toHaveLength(1)
  })
})
