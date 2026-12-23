// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { moveOpening, resizeOpening } from '../../core/commands/handlers/opening-commands'
import { FIXTURE_IDS } from '../../core/commands/testing/extensions-fixture'
import type { DocumentHandle } from '../../session'
import { createTestPorts, openOrThrow, workspaceRequest } from '../../session/testing'
import {
  NARROW_OPENING_ID,
  NARROW_WIDTH_MM,
  OVER_DOOR_ID,
  placeProject,
  ruleBreakingProject,
} from './rule-breaking-document-test-support'

const PROJECT_ID = 'a'
const FLOOR = FIXTURE_IDS.groundFloor
const SIDE_DOOR_NEW_POSITION_MM = 800
const CLEAR_OF_THE_OTHER_DOOR_MM = 500
const STILL_OVER_THE_OTHER_DOOR_MM = 1100
const TALLER_MM = 2100

/** The handle of the stored document, which lists its two breaks. */
async function openedWithBreaks(): Promise<DocumentHandle> {
  const ports = createTestPorts()
  await placeProject(ports, PROJECT_ID, ruleBreakingProject())
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  expect(handle.ruleBreaks).toHaveLength(2)
  return handle
}

function openingOf(handle: DocumentHandle, id: string) {
  const openings = handle.session.getProject().floors[0]?.openings
  const opening = openings?.find((candidate) => candidate.id === id)
  if (opening === undefined) throw new Error(`the project has no ${id}`)
  return opening
}

function resized(handle: DocumentHandle, id: string, changes: { width?: number; height?: number }) {
  const { width, height, sillHeight } = openingOf(handle, id)
  return resizeOpening(FLOOR, id, { width, height, sillHeight, ...changes })
}

describe('editing an open project that breaks rules', () => {
  it('applies an edit to an element that breaks none', async () => {
    const handle = await openedWithBreaks()

    const command = moveOpening(FLOOR, FIXTURE_IDS.sideOpening, SIDE_DOOR_NEW_POSITION_MM)

    expect(handle.session.dispatch(command).status).toBe('applied')
  })

  it('applies a new height for a door that another door overlaps', async () => {
    const handle = await openedWithBreaks()

    const command = resized(handle, FIXTURE_IDS.mainOpening, { height: TALLER_MM })

    expect(handle.session.dispatch(command).status).toBe('applied')
  })

  it('applies a move that takes an overlapping door clear', async () => {
    const handle = await openedWithBreaks()

    const command = moveOpening(FLOOR, OVER_DOOR_ID, CLEAR_OF_THE_OTHER_DOOR_MM)

    expect(handle.session.dispatch(command).status).toBe('applied')
    expect(openingOf(handle, OVER_DOOR_ID).position).toBe(CLEAR_OF_THE_OTHER_DOOR_MM)
  })

  it('refuses a move that leaves the doors overlapping', async () => {
    const handle = await openedWithBreaks()
    const before = handle.session.getProject()

    const command = moveOpening(FLOOR, OVER_DOOR_ID, STILL_OVER_THE_OTHER_DOOR_MM)

    expect(handle.session.dispatch(command)).toMatchObject({
      status: 'rejected',
      rejection: { rule: 'opening/no-overlap' },
    })
    expect(handle.session.getProject()).toBe(before)
  })

  it('applies a wider width for an opening that is still too narrow with it', async () => {
    const handle = await openedWithBreaks()

    const command = resized(handle, NARROW_OPENING_ID, { width: 2 * NARROW_WIDTH_MM })

    expect(handle.session.dispatch(command).status).toBe('applied')
  })

  it('refuses a width that makes a too narrow opening narrower', async () => {
    const handle = await openedWithBreaks()

    const command = resized(handle, NARROW_OPENING_ID, { width: NARROW_WIDTH_MM / 2 })

    expect(handle.session.dispatch(command)).toMatchObject({
      status: 'rejected',
      rejection: { rule: 'opening/minimum-width' },
    })
  })
})
