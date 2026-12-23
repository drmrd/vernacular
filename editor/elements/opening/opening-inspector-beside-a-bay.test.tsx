import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  OPENING_KIND_ID,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
} from '../../../core'
import { sampleBay } from '../../../core/bay/bay-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { openingEditor } from './opening-editor'

afterEach(cleanup)

// The door stands at 2000 on a wall 8000 long and the bay starts at 3000, so a door 2500 wide
// fits only with its middle at 1750 or before. The project is metric, so a bare number is read
// as meters.
const DOOR_POSITION_MM = 2000
const BAY_POSITION_MM = 3500
const BAY_WIDTH_MM = 1000
const BAY_DEPTH_MM = 300
const TYPED_WIDTH_MM = 2500
const SLID_POSITION_MM = 1750

describe('Opening editor inspector beside a bay', () => {
  it('slides the door clear of a bay on the same wall to make a committed width fit', async () => {
    const user = userEvent.setup()
    const project = createEmptyProject({
      name: 'T',
      units: 'metric',
      period: 'modern',
      appVersion: '0.0.0',
    })
    const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 })
    const door = createOpening({
      id: 'door-1',
      type: 'single-swing-door',
      hostWallId: wall.id,
      position: DOOR_POSITION_MM,
      width: 900,
    })
    project.floors = [
      {
        ...createFloor('Ground', { id: 'g', walls: [wall] }),
        openings: [door],
        bays: [
          sampleBay({
            hostWallId: wall.id,
            position: BAY_POSITION_MM,
            width: BAY_WIDTH_MM,
            depth: BAY_DEPTH_MM,
          }),
        ],
      },
    ]
    const { session } = renderElementInspector(openingEditor, {
      project,
      element: { kind: OPENING_KIND_ID, id: 'door-1' },
    })

    const field = screen.getByLabelText('Width')
    await user.clear(field)
    await user.type(field, '2.5{Enter}')

    const [edited] = session.getProject().floors[0]!.openings
    expect([edited!.width, edited!.position]).toEqual([TYPED_WIDTH_MM, SLID_POSITION_MM])
  })
})
