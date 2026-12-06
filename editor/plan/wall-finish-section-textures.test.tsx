import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../bridge'
import { GRASS, withInstalledTextures } from '../paint/texture-picker-test-support'
import { WallFinishSection } from './wall-finish-section'

afterEach(cleanup)

describe('WallFinishSection image textures', () => {
  it('the wall finish section offers image textures for the selected face', async () => {
    render(
      withInstalledTextures(
        [GRASS],
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          <WallFinishSection
            wallId="w1"
            treatmentFor={() => undefined}
            recent={[]}
            dispatch={vi.fn()}
          />
        </SurfaceSelectionProvider>,
      ),
    )

    expect(await screen.findByRole('radio', { name: GRASS.name })).toBeInTheDocument()
  })
})
