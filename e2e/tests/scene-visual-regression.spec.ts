import { test, expect, type Page } from '@playwright/test'
import { sampleTextureEntry, serveSampleTextures } from './image-texture-samples'
import { settledHarnessCanvas } from './scene-helpers'

// The three-dimensional render harness boots a deterministic, fixed-size scene via the
// `?fixture=scene-harness` seam (see app/app.tsx) and screenshots the rendered canvas.
// The renderer forces the WebGL 2 backend, so the committed baseline is a hardware-WebGL
// render named with a `-webgl` suffix that never collides with a future WebGPU baseline.
//
// Self-skip policy: unlike the absent-WebGPU case, the harness renders via whatever
// backend the runner provides and only self-skips when no WebGL 2 context can be created
// at all (a runner with no usable GPU stack), so it does not vacuously skip everywhere.

// Pixel-approximate, not pixel-exact: a generous per-pixel threshold and a tolerant
// different-pixel ratio absorb graphics-driver and antialiasing variation on the wall
// shell, since the deterministic geometry is already proven by the Node geometry tests
// (ADR-0061) and the lighting math by the engine and core tests (ADR-0065).
const SHELL_TOLERANCE = { threshold: 0.35, maxDiffPixelRatio: 0.05 }

// The standing tolerance lets 3840 pixels change, and it compares copper and roofing as one color,
// so a house passes it with a chimney or its gutters gone. A capture that guards the pieces of a
// house takes this one instead. The smallest piece in view is the garden window, and 41 pixels
// change when it goes. A repeated capture changes none, on the development Mac and on the CI runner
// alike, so 20 stands midway between the two.
const PIECE_TOLERANCE = { threshold: 0.1, maxDiffPixels: 20 }

// An image settles after the first lit frame; under several local workers on one GPU that takes
// longer than the default 5 s expect limit.
const TEXTURES_SETTLED_TIMEOUT_MS = 20_000

// The joints of a floor pattern take few pixels, and the standing tolerance passes another pattern
// or a flat color in their place. This is the tolerance of the image textures.
const FLOOR_PATTERN_TOLERANCE = { threshold: 0.1, maxDiffPixelRatio: 0.01 }

// A pale finish differs so little from a bare wall that a threshold of 0.1 sees no wallpaper and
// only 7 pixels of a wainscot. At 0.03 a room without its paper differs in 10390 pixels, and a room
// without its wainscot in 482. A repeated capture changes none, so 240 is half of the smaller one.
const PALE_FINISH_TOLERANCE = { threshold: 0.03, maxDiffPixels: 240 }

type Tolerance =
  | typeof SHELL_TOLERANCE
  | typeof PIECE_TOLERANCE
  | typeof FLOOR_PATTERN_TOLERANCE
  | typeof PALE_FINISH_TOLERANCE
type ShellSnapshot = string | { readonly name: string; readonly tolerance: Tolerance }

function snapshotOfPieces(name: string): ShellSnapshot {
  return { name, tolerance: PIECE_TOLERANCE }
}

async function captureShell(page: Page, query: string, snapshot: ShellSnapshot): Promise<void> {
  const { name, tolerance } =
    typeof snapshot === 'string' ? { name: snapshot, tolerance: SHELL_TOLERANCE } : snapshot
  // The harness renders a single static frame on mount (no animation). The helper waits until
  // the harness has drawn its ready frame (data-harness-ready), so the screenshot captures that
  // frame and not an earlier one. With preserveDrawingBuffer off a 2D-readback of the canvas
  // reads an already-cleared buffer, so the compositor screenshot is the source of truth, not
  // an in-page pixel poll.
  const canvas = await settledHarnessCanvas(page, query, 'scene harness')

  await expect(canvas).toHaveScreenshot(name, tolerance)
}

test.describe('Three-dimensional scene visual baseline', () => {
  test('renders the lit wall shell to a stable canvas', async ({ page }) => {
    await captureShell(page, '', 'scene-shell-webgl.png')
  })

  test('renders the painted wall shell to a stable canvas', async ({ page }) => {
    await captureShell(page, '&paint=demo', 'scene-shell-painted-webgl.png')
  })

  // The junction fixture (ADR-0080) renders a T-junction and an acute three-way bay,
  // the busier junctions the four-corner shell does not exercise. The baseline confirms
  // they read as one solid with opaque tops and no spikes.
  test('renders the mitered T-junction and acute bay to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=junctions', 'scene-junctions-webgl.png')
  })

  // The furniture fixture (ADR-0094) places one massing box in the room, so the baseline
  // confirms a placed piece renders as the distinct semi-transparent red placeholder for an
  // unloaded asset, standing at its footprint and height; the shell does not otherwise
  // exercise furniture geometry.
  test('renders a furniture massing box in the room to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=furniture', 'scene-furniture-webgl.png')
  })

  // The adjacent-rooms fixture (ADR-0129, ADR-0150) renders two rooms sharing an interior
  // wall, built through the real derive pipeline and viewed from below the floor datum so
  // the shared slab boundary the wall normally hides is exposed. This is the one place a
  // static frame can witness the formerly z-fighting pair: from below, both rooms' base
  // caps are front facing and drawn, so a regression that reopens the ADR-0129 overlap
  // would z-fight the two coincident caps right here in the baseline. The four-corner shell
  // has no shared interior wall and so does not exercise this pair.
  test('renders the adjacent-rooms shared slab boundary from below to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=adjacent-rooms', 'scene-adjacent-rooms-webgl.png')
  })

  // The roof fixtures (core roof factories, derived through the real pipeline) render the
  // 6000 by 4000 mm room under a hip roof and under a gable roof. The baselines confirm the
  // eave overhang shades the wall below it and the gable ends are closed.
  test('renders a hip roof over the room to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=hip-roof', 'scene-hip-roof-webgl.png')
  })

  test('renders a gable roof over the room to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=gable-roof', 'scene-gable-roof-webgl.png')
  })

  // The roof-finishes paint puts wood shingles on the whole hip roof and slate on its south
  // slope. The camera sees the south slope and the east hip, so the baseline shows two
  // distinct roofing patterns.
  test('renders a hip roof finished in shingles and slate to a stable canvas', async ({ page }) => {
    await captureShell(
      page,
      '&scene=hip-roof&paint=roof-finishes',
      'scene-hip-roof-finishes-webgl.png',
    )
  })

  // The joined-roofs fixture is an invented two-story house, 10000 by 7000 mm, built through the
  // real derive pipeline. Its upper floor has a hip roof joined by a 4000 mm wide cross gable on
  // the front, and a one-story wing on the east side has its own lower gable roof that meets
  // the main walls. The baseline shows the hip, the cross gable with its two valleys, and the wing
  // roof with nothing missing or floating.
  test('renders a house with a hip roof, a cross gable, and a lower wing roof to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=joined-roofs', 'scene-joined-roofs-webgl.png')
  })

  // The canted bay fixture is an invented two-story house with a canted bay on the south wall.
  // The bay has its own hip roof against the main wall. The roof is too small for this shell
  // tolerance to catch alone; the node tests in core/roof/canted-bay-roof.test.ts pin its facets.
  test('renders a canted bay with its own hip roof against the house wall to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=canted-bay-roof', 'scene-canted-bay-roof-webgl.png')
  })

  // The bay and bow fixture is an invented one-story house with a canted bay that has a head
  // height on its south wall and a bow window on its east wall. The head band, the facets with
  // their windows, and the mitered corners are too fine for this tolerance to catch alone; the
  // geometry tests in engine/scene/wall-builder-bay-head.test.ts pin them.
  test('renders a canted bay with a head and a bow window to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=bay-and-bow', 'scene-bay-and-bow-webgl.png')
  })

  // The edge courtyard fixture is an invented one-story house with a walled yard behind it.
  // The house rooms are roofed and the garden walls stand bare, with no roof over the yard.
  test('renders a house roofed beside a walled yard whose garden walls stay bare to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=edge-courtyard-roof', 'scene-edge-courtyard-roof-webgl.png')
  })

  // The chimney fixtures render a bare 610 mm stack above the wall top, and the same stack
  // passing through the south plane of the hip roof, where the stack and the plane meet
  // without a gap.
  test('renders a chimney stack above the walls to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=chimney', 'scene-chimney-webgl.png')
  })

  test('renders a chimney stack through the hip roof to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=chimney-roof', 'scene-chimney-roof-webgl.png')
  })

  // The chimney breasts fixture stands a free 610 mm stack in the middle of the room and one
  // flush against the inner face of the north wall, with no roof. The room is cut around both
  // stacks, so neither floor nor ceiling finish shows under a stack, the floor line has no gap,
  // the side faces of the openings are closed, and the wall behind the flush stack does not
  // flicker. The interior view stands inside the room, looking northeast at both stacks.
  test('renders a room cut around a center stack and a flush stack to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=chimney-breasts', 'scene-chimney-breasts-webgl.png')
  })

  test('renders the inside of a room cut around two stacks to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=chimney-breasts-interior',
      'scene-chimney-breasts-interior-webgl.png',
    )
  })

  // The porch fixtures (core porch factory, derived through the real pipeline) stand on the
  // south wall with the grade 600 mm below the floor. At 320 by 240 the view looks down on the
  // hip roof, so the baselines show the roof over the porch, the deck, the steps, and the
  // railings; unit tests pin the column footing on the piers. The stoop shows a deck and its
  // flight with nothing above them.
  test('renders a porch with columns, railing, steps, and roof to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=porch', 'scene-porch-webgl.png')
  })

  test('renders a stoop with one flight of steps to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=porch-stoop', 'scene-porch-stoop-webgl.png')
  })

  // The porch roof stands above the eave of the hip roof over the room, so it dies into the hip
  // roof along two valleys, with no slot left at the wall.
  test('renders a porch roof joined to a one-story hip roof to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=porch-roof-join', 'scene-porch-roof-join-webgl.png')
  })

  // A porch with no roof wraps the south-west corner of the room, so the view from above shows
  // one deck round the corner with no line across it, and columns and railings on the open edges
  // only.
  test('renders an L-shaped porch round the corner of the room to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=porch-l-shaped', 'scene-porch-l-shaped-webgl.png')
  })

  // The same porch under a hip roof that turns the corner below the eave of the hip roof over the
  // room: one fascia runs round the corner, and a hip rises toward the corner of the house.
  test('renders a wrap-around porch roof with a hip at the corner to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=porch-wrap-around', 'scene-porch-wrap-around-webgl.png')
  })

  // A porch in the angle of an L-shaped house turns a corner of its own between two open edges,
  // where its roof takes a valley that runs up to the inside corner of the house.
  test('renders a porch roof with a valley in an inside corner to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=porch-inside-corner', 'scene-porch-inside-corner-webgl.png')
  })

  // A porch on the south wall with a mansard roof and a flat deck above its break, under the hip
  // roof of the room: three steep lower planes, the break line, and the deck meeting the room roof.
  test('renders a decked mansard porch beside the hip roof of the room to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=porch-mansard', 'scene-porch-mansard-webgl.png')
  })

  // The wrap-around porch with a mansard roof: four lower planes and four upper planes that turn
  // the corner and run on into the hip roof of the room, with a break line between each pair.
  test('renders a wrap-around mansard porch roof to a stable canvas', async ({ page }) => {
    await captureShell(
      page,
      '&scene=porch-mansard-wrap-around',
      'scene-porch-mansard-wrap-around-webgl.png',
    )
  })

  // An invented two-story house whose upper floor has a mansard roof with a flat deck and whose
  // one-story south wing has a gambrel roof running into the main block: four steep lower planes,
  // a level break, the deck, the wing's upper planes and five-corner gable, and the valleys.
  test('renders a mansard house with a gambrel wing to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=two-plane-roof-house', 'scene-two-plane-roof-house-webgl.png')
  })

  // An invented two-story house with copper-lined box gutters on two eaves of its hip roof and
  // EPDM-lined ones on its one-story wing, seen from close by, down into the corner where the
  // copper troughs meet.
  test('renders a house with box gutters to a stable canvas', async ({ page }) => {
    await captureShell(
      page,
      '&scene=box-gutter-house',
      snapshotOfPieces('scene-box-gutter-house-webgl.png'),
    )
  })
})

test.describe('The stoop of mixed materials', () => {
  // The stoop of `porch-stoop` with a masonry deck, a masonry flight, and a wood flight on the side
  // that the camera sees. It covers few pixels, so the capture takes the strict tolerance.
  test('renders a masonry stoop with a masonry flight and a wood flight to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=porch-mixed-materials',
      snapshotOfPieces('scene-porch-mixed-materials-webgl.png'),
    )
  })
})

test.describe('The porch with stone steps', () => {
  // A stone deck with a flight between sloped cheek walls on its front and one between level cheek
  // walls on the side that the camera sees. The nosings and the walls cover few pixels, so the
  // capture takes the strict tolerance.
  test('renders a stone deck with two stone flights and their cheek walls to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=porch-stone-steps',
      snapshotOfPieces('scene-porch-stone-steps-webgl.png'),
    )
  })
})

test.describe('The building with every roof shape', () => {
  // The invented building that holds every roof, porch, chimney, and bay window together, from its
  // front: the gambrel roof with its box gutters and a cross gable, the canted bay roof, the garden
  // window, the mansard porch, the wing with a porch roof joined to its roof along valleys, both
  // chimney stacks, and the open walled court.
  test('renders the front of a building with every roof shape to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=every-roof-building',
      snapshotOfPieces('scene-every-roof-building-webgl.png'),
    )
  })

  // The same building from behind: the oriel under its roof on the upper story, the porch that
  // wraps the corner and takes an arm between two valleys, and the bow window under its roof.
  test('renders the back of a building with every roof shape to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=every-roof-building-rear',
      snapshotOfPieces('scene-every-roof-building-rear-webgl.png'),
    )
  })

  // The same building in masonry, siding, and stucco. The ground story is in Flemish bond, which
  // runs from the main front over the tee onto the front of the wing with no change; the front of
  // the upper story is in shingles, and both stacks are in brick.
  test('renders the front of a clad building to a stable canvas', async ({ page }) => {
    await captureShell(
      page,
      '&scene=every-roof-building&paint=clad-building',
      snapshotOfPieces('scene-every-roof-building-clad-webgl.png'),
    )
  })

  // From behind: coursed stone on the far garden wall, board and batten on the garden wall that
  // meets it, stucco on the back of the upper story, and clapboard on its west side.
  test('renders the back of a clad building to a stable canvas', async ({ page }) => {
    await captureShell(
      page,
      '&scene=every-roof-building-rear&paint=clad-building',
      snapshotOfPieces('scene-every-roof-building-rear-clad-webgl.png'),
    )
  })

  // A finish area of 900 mm around the foot of a ground story in slate: the brick base goes around
  // the facets of the bay, under the garden window, and on over the tee onto the front of the wing.
  test('renders a brick base under the claddings of a building to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=every-roof-building&paint=story-cladding&regions=brick-base',
      snapshotOfPieces('scene-every-roof-building-brick-base-webgl.png'),
    )
  })
})

test.describe('The house with masonry openings', () => {
  // An invented two-story house with brick below and clapboard above. The door and the window in
  // the brick have a stone lintel, and the window a stone sill; the windows in the clapboard have
  // neither.
  test('renders stone sills and lintels in the brick story only to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=masonry-openings&paint=masonry-openings',
      snapshotOfPieces('scene-masonry-openings-webgl.png'),
    )
  })
})

test.describe('A floor pattern', () => {
  // The strip wood floor seen from 150 mm above it, so its boards of 57 mm fill the frame. The end
  // joints are too faint for the tolerance; the unit tests of the pattern texture pin them.
  test('renders a strip wood floor from close by to a stable canvas', async ({ page }) => {
    await captureShell(page, '&scene=floor-pattern-close&paint=floor-pattern:wood-strip', {
      name: 'scene-wood-strip-floor-webgl.png',
      tolerance: FLOOR_PATTERN_TOLERANCE,
    })
  })
})

test.describe('An interior wall covering', () => {
  // A striped wallpaper on every wall of the room, from inside it: the stripes stand plumb and the
  // paper covers the return wall and the wall over the door.
  test('renders a papered room to a stable canvas', async ({ page }) => {
    await captureShell(
      page,
      '&scene=image-textures-interior&paint=wall-covering:striped-wallpaper',
      { name: 'scene-wall-covering-webgl.png', tolerance: PALE_FINISH_TOLERANCE },
    )
  })
})

test.describe('The joint between two stories', () => {
  // An invented two-story house whose upper story overhangs its front and covers only part of the
  // ground floor: a floor structure closes the joint, under two rooms that meet over the overhang.
  test('renders a closed joint and an overhang over a porch to a stable canvas', async ({
    page,
  }) => {
    await captureShell(page, '&scene=story-joint', snapshotOfPieces('scene-story-joint-webgl.png'))
  })

  // Each story has its own cladding. A partition meets the front wall of the upper story in a tee:
  // the cladding covers the joint there and the edge of the floor structure below it.
  test('renders a cladding for each story over a tee and the joint to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=story-joint&paint=story-cladding',
      snapshotOfPieces('scene-story-joint-clad-webgl.png'),
    )
  })

  // A brick base on that house: it turns the front corner and runs on over the tee under the slate,
  // and the shingles above still end at the edge between the stories.
  test('renders a brick base under two claddings to a stable canvas', async ({ page }) => {
    await captureShell(
      page,
      '&scene=story-joint&paint=story-cladding&regions=brick-base',
      snapshotOfPieces('scene-story-joint-brick-base-webgl.png'),
    )
  })

  // The painted ceiling of the ground-floor room lies in the plane of the underside of the floor
  // structure above. Seen nearly edge-on, the ceiling must still be the one that shows.
  test('renders a painted ceiling under a floor structure to a stable canvas', async ({ page }) => {
    await captureShell(
      page,
      '&scene=story-joint-interior&paint=story-joint',
      snapshotOfPieces('scene-story-joint-interior-webgl.png'),
    )
  })

  // An image on the front wall of the west upper room and a solid color on its west wall. Each
  // finish runs on into the floor structure under its wall, the image without a shift.
  test('renders wall finishes that run on over the joint to a stable canvas', async ({ page }) => {
    await serveSampleTextures(page)
    const paint = `story-joint-painted:${sampleTextureEntry('exterior', 'course')}`
    const canvas = await settledHarnessCanvas(
      page,
      `&scene=story-joint-painted&paint=${paint}`,
      'scene harness',
    )
    // An image that has not loaded shows its tint, which must not become the baseline.
    await expect(page.getByTestId('scene-harness')).toHaveAttribute(
      'data-surface-textures',
      'ready',
      { timeout: TEXTURES_SETTLED_TIMEOUT_MS },
    )

    await expect(canvas).toHaveScreenshot('scene-story-joint-painted-webgl.png', PIECE_TOLERANCE)
  })
})

test.describe('The house with a shed roof over an upper porch', () => {
  // An invented two-story house, seen from below the high front of its shed roof: the shingles
  // show from underneath. The one-story wing has a shed roof whose high gable is not square to its
  // eave, and no strip of that wall stands above its roofing. Each story has a porch; the piers of
  // the upper one end on its deck, and no skirt covers the porch below.
  test('renders the underside of a shed roof over a porch on each story to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=shed-roof-upper-porch&paint=roof-finishes',
      snapshotOfPieces('scene-shed-roof-upper-porch-webgl.png'),
    )
  })
})

test.describe('Two adjacent rooms with different floor finishes', () => {
  // The rooms of the adjacent-rooms fixture from over the wall tops (ADR-0308). The left floor has
  // a finish of its own and the right one shows the finish of the story, up to the wall between them.
  test('renders the floor of each room in the finish it shows to a stable canvas', async ({
    page,
  }) => {
    await captureShell(
      page,
      '&scene=adjacent-rooms-finishes&paint=room-finishes',
      'scene-adjacent-rooms-finishes-webgl.png',
    )
  })

  // The left room has a beadboard wainscot, a finish area of 900 mm around its walls. The right
  // room, on the other side of the wall between them, has none.
  test('renders a wainscot in one of two rooms to a stable canvas', async ({ page }) => {
    await captureShell(
      page,
      '&scene=adjacent-rooms-finishes&paint=room-finishes&regions=wainscot',
      { name: 'scene-adjacent-rooms-wainscot-webgl.png', tolerance: PALE_FINISH_TOLERANCE },
    )
  })
})
