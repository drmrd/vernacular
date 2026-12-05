// Test-only support for the furniture inspector suites.
import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { createFurnitureInstance, type Command } from '../../core'
import { FurnitureInspector } from './furniture-inspector'

export const FLOOR_ID = 'floor-1'
export const FURNITURE_ID = 'f1'

export function buildFurniture(elevationZ = 0) {
  return createFurnitureInstance({
    id: FURNITURE_ID,
    assetRef: { scope: 'user', contentHash: 'h' },
    position: { x: 0, y: 0 },
    footprint: { width: 600, depth: 400 },
    height: 750,
    elevationZ,
    name: 'Chair',
  })
}

export function renderInspector(dispatch: (command: unknown) => void, elevationZ = 0) {
  render(
    <FurnitureInspector
      floorId={FLOOR_ID}
      furniture={buildFurniture(elevationZ)}
      units="metric"
      dispatch={dispatch as never}
    />,
  )
}

export function commandOfType<P>(
  dispatch: ReturnType<typeof vi.fn>,
  type: string,
): Command<P> | undefined {
  return dispatch.mock.calls.find((call) => call[0]?.type === type)?.[0] as Command<P> | undefined
}
