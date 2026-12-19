import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import type { Site, UnitSystem } from '../../core'
import { SiteEditor } from './site-editor'

afterEach(cleanup)

function renderGroundLevel(site: Site, units: UnitSystem): HTMLElement {
  render(<SiteEditor site={site} units={units} dispatch={vi.fn()} />)
  return screen.getByRole('textbox', { name: 'Ground level' })
}

describe('the ground level field of the site panel', () => {
  it('shows a ground level below floor zero in meters for a metric project', () => {
    expect(renderGroundLevel({ gradeElevation: -600 }, 'metric')).toHaveValue('-0.6')
  })

  it('shows a ground level below floor zero in feet for an imperial project', () => {
    expect(renderGroundLevel({ gradeElevation: -609.6 }, 'imperial')).toHaveValue('-2')
  })

  it('shows zero for a site with no ground level set', () => {
    expect(renderGroundLevel({}, 'metric')).toHaveValue('0')
  })

  it('describes the level as measured from floor zero', () => {
    expect(renderGroundLevel({ gradeElevation: -600 }, 'metric')).toHaveAccessibleDescription(
      /floor zero/i,
    )
  })
})
