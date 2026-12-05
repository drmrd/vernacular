// Test-only support for the furniture inspector suites.
import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { createFurnitureInstance, type Command } from '../../core'
import { FurnitureInspector } from './furniture-inspector'

export const FLOOR_ID = 'floor-1'
export const FURNITURE_ID = 'f1'
export const WIDTH_MM = 600
export const DEPTH_MM = 400
export const HEIGHT_MM = 750

type FurnitureOverrides = Partial<Parameters<typeof createFurnitureInstance>[0]>

export function buildFurniture(overrides: FurnitureOverrides = {}) {
  return createFurnitureInstance({
    id: FURNITURE_ID,
    assetRef: { scope: 'user', contentHash: 'h' },
    position: { x: 0, y: 0 },
    footprint: { width: WIDTH_MM, depth: DEPTH_MM },
    height: HEIGHT_MM,
    name: 'Chair',
    ...overrides,
  })
}

export function renderInspector(
  dispatch: (command: Command) => void,
  overrides: FurnitureOverrides = {},
) {
  render(
    <FurnitureInspector
      floorId={FLOOR_ID}
      furniture={buildFurniture(overrides)}
      units="metric"
      dispatch={dispatch}
    />,
  )
}

export function commandOfType<P>(
  dispatch: ReturnType<typeof vi.fn>,
  type: string,
): Command<P> | undefined {
  return dispatch.mock.calls.find((call) => call[0]?.type === type)?.[0] as Command<P> | undefined
}
