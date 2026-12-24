import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setFloorCeilingHeight } from '../../core'
import { rejectedOutcome } from '../plan/rejected-outcome-test-support'
import { renderEditorShell } from './editor-shell-test-support'

const REFUSAL_SENTENCE = 'This floor cannot be added.'

async function pressAddFloor() {
  await userEvent.click(screen.getByRole('button', { name: /add floor/i }))
}

/** What the alert and status regions of the page hold, which is what a screen reader is told. */
function toldToTheUser(): string {
  const regions = [...screen.queryAllByRole('alert'), ...screen.queryAllByRole('status')]
  return regions.map((region) => region.textContent).join(' ')
}

describe('Add floor in the editor shell', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {})
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('adds a floor on a 250 mm structure above a 3048 mm ceiling', async () => {
    const { session } = renderEditorShell()
    const groundFloorId = session.getProject().floors[0]!.id
    session.dispatch(setFloorCeilingHeight(groundFloorId, 3048))

    await pressAddFloor()

    expect(session.getProject().floors.map((floor) => floor.elevation)).toEqual([0, 3298])
  })

  it('tells the user why a rule refused the new floor', async () => {
    const { session } = renderEditorShell()
    vi.spyOn(session, 'dispatch').mockReturnValue(
      rejectedOutcome({ rule: 'floor/story-fit', message: REFUSAL_SENTENCE, detail: null }),
    )

    await pressAddFloor()

    await waitFor(() => expect(toldToTheUser()).toContain(REFUSAL_SENTENCE))
  })
})
