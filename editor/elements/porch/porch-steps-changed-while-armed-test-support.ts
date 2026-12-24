import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { mountPorchWithGround, type MountedPorch } from './porch-steps-ghost-test-support'
import { pressOnAddSteps, startingPoint } from './porch-steps-keyboard-test-support'

/** A lower deck, whose flights have fewer treads, so a ghost of the deck as it was shows. */
export const TYPED_DROP_MM = 300

const MILLIMETERS_PER_METER = 1000

export const deckDropField = (): HTMLInputElement =>
  screen.getByLabelText<HTMLInputElement>('Deck drop')

/** Types over the deck drop and waits until the porch follows, with the field still focused. */
export async function typeADeckDrop(
  { storedPorch }: Pick<MountedPorch, 'storedPorch'>,
  dropMm: number = TYPED_DROP_MM,
): Promise<void> {
  await userEvent.clear(deckDropField())
  await userEvent.type(deckDropField(), String(dropMm / MILLIMETERS_PER_METER))
  await waitFor(() => expect(storedPorch()?.deckDrop).toBe(dropMm))
}

/** The far side is 6 m long, so a flight this wide in its middle leaves no room on either side. */
export const WIDTH_THAT_TAKES_THE_ROOM_MM = 4500
export const WIDTH_THAT_LEAVES_ROOM_MM = 1300

/**
 * Replaces a measure of the flight on the far side and waits until the porch follows. The text goes
 * in at once, so that a slow run does not rest on a part of it, which would be a width of its own.
 */
export async function typeOnTheFarFlight(
  { storedPorch }: Pick<MountedPorch, 'storedPorch'>,
  measure: 'width' | 'position',
  mm: number,
): Promise<void> {
  const flight = within(screen.getByRole('group', { name: 'South steps' }))
  const field = flight.getByLabelText(measure === 'width' ? 'Width' : 'Position')
  await userEvent.clear(field)
  await userEvent.paste(String(mm / MILLIMETERS_PER_METER))
  await waitFor(() => expect(storedPorch()?.steps[0]?.[measure]).toBe(mm))
}

/** The point `steps` presses of ArrowRight further on. */
export const eastwardOf = (point: Point, steps = 1): Point => ({
  x: point.x + steps * CANDIDATE_STEP_MM,
  y: point.y,
})

/** The point `steps` presses of ArrowUp further on. */
export const northOf = (point: Point, steps = 1): Point => ({
  x: point.x,
  y: point.y + steps * CANDIDATE_STEP_MM,
})

/** The placement armed from the keyboard, with the ghost one arrow key from the starting place. */
export async function armedOneStepOn() {
  const mounted = mountPorchWithGround()
  await pressOnAddSteps('{Enter}')
  const start = startingPoint(mounted)
  await pressOnAddSteps('{ArrowUp}')
  const moved = northOf(start)
  mounted.expectGhostToShow(mounted.drawnAt(moved))
  return { mounted, moved }
}

/** The live region of the plan, which speaks for the armed tool while the plan shows. */
export function planLiveRegion(): Element {
  const region = document.querySelector('.plan-overlay__live')
  if (region === null) throw new Error('The plan shows no live region')
  return region
}

/** The live region of the 3D pane, which speaks for the armed tool while the plan is hidden. */
export const sceneLiveRegion = (): Element => screen.getByTestId('scene-tool-status')

const textsAnnouncedBy = ({ type, target, addedNodes }: MutationRecord): string[] =>
  type === 'characterData'
    ? [target.textContent ?? '']
    : Array.from(addedNodes, (node) => node.textContent ?? '')

/**
 * Listens to a live region as a screen reader does, which speaks a sentence again when its node is
 * replaced by one with the same text. `spoken` gives every text put into the region since the call.
 */
export function listenTo(region: () => Element) {
  const listened = region()
  const spoken: string[] = []
  const note = (records: MutationRecord[]): void => {
    spoken.push(...records.flatMap(textsAnnouncedBy))
  }
  const observer = new MutationObserver(note)
  observer.observe(listened, { childList: true, characterData: true, subtree: true })
  return {
    spoken: (): readonly string[] => {
      note(observer.takeRecords())
      if (region() !== listened) throw new Error('The live region itself was replaced')
      return [...spoken]
    },
  }
}
