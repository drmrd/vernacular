import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  SET_FURNITURE_ELEVATION,
  SET_FURNITURE_HEIGHT,
  type SetFurnitureElevationParams,
  type SetFurnitureHeightParams,
} from '../../core'
import {
  FLOOR_ID,
  FURNITURE_ID,
  commandOfType,
  renderInspector,
} from './furniture-inspector-test-support'

const RAISED_MM = 2700

afterEach(cleanup)

describe('FurnitureInspector elevation', () => {
  it('shows the furniture instance elevation in the Elevation field', () => {
    renderInspector(vi.fn(), { elevationZ: RAISED_MM })

    const input = screen.getByLabelText('Elevation') as HTMLInputElement
    expect(input.value).toBe('2.7')
  })

  it('dispatches setFurnitureElevation with the parsed elevation when the elevation is committed', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderInspector(dispatch)

    const input = screen.getByLabelText('Elevation')
    await user.clear(input)
    await user.type(input, '2700 mm{Enter}')

    const command = commandOfType<SetFurnitureElevationParams>(dispatch, SET_FURNITURE_ELEVATION)
    expect(command?.params).toEqual({
      floorId: FLOOR_ID,
      furnitureId: FURNITURE_ID,
      elevationZ: RAISED_MM,
    })
  })

  it('dispatches setFurnitureElevation with 0 when the elevation is set back to the floor', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderInspector(dispatch, { elevationZ: RAISED_MM })

    const input = screen.getByLabelText('Elevation')
    await user.clear(input)
    await user.type(input, '0{Enter}')

    const command = commandOfType<SetFurnitureElevationParams>(dispatch, SET_FURNITURE_ELEVATION)
    expect(command?.params.elevationZ).toBe(0)
  })

  it('dispatches setFurnitureElevation when the elevation is committed on blur', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderInspector(dispatch)

    const input = screen.getByLabelText('Elevation')
    await user.clear(input)
    await user.type(input, '2700 mm')
    await user.tab()

    const command = commandOfType<SetFurnitureElevationParams>(dispatch, SET_FURNITURE_ELEVATION)
    expect(command?.params.elevationZ).toBe(RAISED_MM)
  })

  it('dispatches setFurnitureHeight with the parsed height when the height is committed', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderInspector(dispatch)

    const input = screen.getByLabelText('Height')
    await user.clear(input)
    await user.type(input, '900 mm{Enter}')

    const command = commandOfType<SetFurnitureHeightParams>(dispatch, SET_FURNITURE_HEIGHT)
    expect(command?.params).toEqual({
      floorId: FLOOR_ID,
      furnitureId: FURNITURE_ID,
      height: 900,
    })
  })
})
