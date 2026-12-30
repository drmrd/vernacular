import { test, expect } from '@playwright/test'
import { settledHarnessCanvas } from './scene-helpers'

// Brick from close by in the scene harness, where a joint of the mortar takes more than a pixel. In
// the pictures of the whole building a course is about a pixel high, so they cannot tell one bond
// from another. The tolerance is that of the image textures, because the standing one of the harness
// passes another pattern in the same colors.
const COURSES_TOLERANCE = { threshold: 0.1, maxDiffPixelRatio: 0.01 }

test.describe('Brick courses from close by', () => {
  // The south face in Flemish bond and the east face in clapboard: the bed joints are level, and
  // headers and stretchers take turns in each course.
  test('renders brick and siding at a corner to a stable canvas', async ({ page }) => {
    const canvas = await settledHarnessCanvas(page, '&scene=cladding-corner&paint=brick-and-siding')

    await expect(canvas).toHaveScreenshot('scene-cladding-corner-webgl.png', COURSES_TOLERANCE)
  })

  // Common bond on two faces of a stack: the bed joints meet at the edge between the faces and run
  // on around the cap, and one course in seven is of headers.
  test('renders the brick of a chimney stack to a stable canvas', async ({ page }) => {
    const canvas = await settledHarnessCanvas(
      page,
      '&scene=chimney-courses-close&paint=brick-stack',
    )

    await expect(canvas).toHaveScreenshot(
      'scene-chimney-courses-close-webgl.png',
      COURSES_TOLERANCE,
    )
  })
})
