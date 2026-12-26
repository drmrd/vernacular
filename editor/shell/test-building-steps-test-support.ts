import type { Point } from '../../core'
import {
  choose,
  chooseTool,
  elementNames,
  pressButton,
  pressButtonIn,
  pressEnterOnThePlan,
  pressOnThePlan,
  selectElement,
  setSnapping,
  tickIn,
  typeInto,
} from './test-building-editor-test-support'

// The steps that build the invented test building in the editor, in the order a person takes them.
// The y axis of the plan grows to the back of the house, so its front is on y = 0. A corner that
// stands on a wall face is pressed with snapping on, and the other corners with snapping off.

const GROUND = 'Ground'
const UPPER = '2nd Floor'
const WALL_THICKNESS = '0.2'

const MAIN_BLOCK: readonly Point[] = [
  { x: 100, y: 100 },
  { x: 9900, y: 100 },
  { x: 9900, y: 6900 },
  { x: 100, y: 6900 },
  { x: 100, y: 100 },
]
const WING_AND_COURT: readonly Point[] = [
  { x: 9900, y: 100 },
  { x: 13_900, y: 100 },
  { x: 13_900, y: 8900 },
  { x: 9900, y: 8900 },
  { x: 9900, y: 6900 },
]
const WING_BACK: readonly Point[] = [
  { x: 13_900, y: 5000 },
  { x: 9900, y: 5000 },
]
const COURT_CENTER: Point = { x: 12_000, y: 7000 }

async function setUpTheProject(): Promise<void> {
  await choose('Project period', 'victorian')
  await pressButton('Plan view')
  await pressButton('Metric')
  await pressButton('Add floor')
  await typeInto('Ground level', '-0.6')
}

async function drawWalls(...runs: readonly (readonly Point[])[]): Promise<void> {
  await chooseTool('Wall')
  for (const run of runs) {
    pressOnThePlan(...run)
    const closesItself = run[0]!.x === run.at(-1)!.x && run[0]!.y === run.at(-1)!.y
    if (!closesItself) await pressEnterOnThePlan()
  }
  await chooseTool('Select')
  for (const name of elementNames(/^Wall /)) {
    await selectElement(name)
    await typeInto('Thickness', WALL_THICKNESS)
  }
}

async function drawTheWallsOfBothFloors(): Promise<void> {
  await setSnapping(false)
  await pressButton(GROUND)
  await drawWalls(MAIN_BLOCK, WING_AND_COURT, WING_BACK)
  await pressButton(UPPER)
  await drawWalls(MAIN_BLOCK)
}

async function tagTheCourtyard(): Promise<void> {
  await pressButton(GROUND)
  await chooseTool('Select')
  pressOnThePlan(COURT_CENTER)
  await choose('Purpose', 'Courtyard')
}

async function placeTheBaysAndTheGardenWindow(): Promise<void> {
  await pressButton(GROUND)
  await chooseTool('Bay window')
  await choose('Bay type', 'Canted bay')
  pressOnThePlan({ x: 1600, y: 0 })
  await choose('Bay type', 'Bow window')
  pressOnThePlan({ x: 7600, y: 7000 })
  await chooseTool('Window')
  await choose('Opening type', 'garden-window')
  pressOnThePlan({ x: 8600, y: 100 })
  await pressButton(UPPER)
  await chooseTool('Bay window')
  await choose('Bay type', 'Canted bay')
  await choose('Bay preset', 'Oriel')
  pressOnThePlan({ x: 0, y: 1700 })
  await choose('Bay preset', '45 degrees')
}

async function chooseRoofShape(shape: 'Rectangle' | 'Corners'): Promise<void> {
  await chooseTool('Roof')
  await chooseTool(shape)
}

async function drawRectangleRoof(from: Point, to: Point): Promise<void> {
  await chooseRoofShape('Rectangle')
  pressOnThePlan(from, to)
}

async function drawRoofByCorners(...corners: readonly Point[]): Promise<void> {
  await chooseRoofShape('Corners')
  pressOnThePlan(...corners, corners[0]!)
}

/**
 * The roof tool refuses a roof that another roof covers, so the small roof that ends up covered is
 * drawn before the main one.
 */
async function drawTheRoofsOfTheUpperStory(): Promise<void> {
  await pressButton(UPPER)
  await setSnapping(false)
  await drawRectangleRoof({ x: 4000, y: 4000 }, { x: 6000, y: 6000 })
  await drawRectangleRoof({ x: 0, y: 0 }, { x: 10_000, y: 7000 })
  await pressButtonIn('Form', 'Gambrel')
  await tickIn('Gutters', 'Box gutters on all eaves')
  await drawRectangleRoof({ x: 3000, y: -1000 }, { x: 7000, y: 3500 })
  await pressButtonIn('Form', 'Gable')
  await setSnapping(true)
  await drawRoofByCorners(
    { x: 0, y: 2640 },
    { x: -450, y: 2190 },
    { x: -450, y: 1210 },
    { x: 0, y: 760 },
  )
  await tickIn('Against a wall', 'East side')
}

/**
 * The west corners of the wing roof lie on the outer face of the upper wall, 100 mm east of the
 * wall center line a corner would snap to, so snapping is off for them.
 */
async function drawTheRoofsOfTheGroundFloor(): Promise<void> {
  await pressButton(GROUND)
  await setSnapping(false)
  await drawRectangleRoof({ x: 10_000, y: 0 }, { x: 14_000, y: 5000 })
  await setSnapping(true)
  await drawRoofByCorners(
    { x: 360, y: 0 },
    { x: 960, y: -600 },
    { x: 2240, y: -600 },
    { x: 2840, y: 0 },
  )
  await drawRoofByCorners(
    { x: 8830, y: 7000 },
    { x: 8400, y: 7280 },
    { x: 7880, y: 7430 },
    { x: 7320, y: 7430 },
    { x: 6800, y: 7280 },
    { x: 6370, y: 7000 },
  )
}

async function drawThePorches(): Promise<void> {
  await pressButton(GROUND)
  await setSnapping(false)
  await chooseTool('Porch')
  pressOnThePlan({ x: 10_500, y: 0 }, { x: 13_500, y: -2000 })
  pressOnThePlan({ x: 3600, y: 0 }, { x: 6600, y: -1800 })
  await pressButtonIn('Roof form', 'Mansard')
  await chooseTool('Porch')
  pressOnThePlan({ x: -2000, y: 9000 }, { x: 5000, y: 3400 })
  await pressButton('Add arm')
  pressOnThePlan({ x: 2500, y: 10_500 }, { x: 4500, y: 9000 })
  await addTheFlightsOfSteps()
}

/** For each porch, in the order drawn, a point just outside the open edge where its steps go. */
const FLIGHT_PLACES: readonly (readonly [porch: RegExp, at: Point])[] = [
  [/^Porch 1/, { x: 12_000, y: -2020 }],
  [/^Porch 2/, { x: 5100, y: -1820 }],
  [/^Porch 3/, { x: 1500, y: 9020 }],
]

/** A new porch has no steps, so each one takes its flight from "Add steps" and a press. */
async function addTheFlightsOfSteps(): Promise<void> {
  await chooseTool('Select')
  for (const [porch, at] of FLIGHT_PLACES) {
    await selectElement(porch)
    await pressButton('Add steps')
    pressOnThePlan(at)
  }
}

/** A press this near an inner wall face sets the stack flush against it. */
async function placeTheChimneyStacks(): Promise<void> {
  await pressButton(GROUND)
  await setSnapping(true)
  await chooseTool('Chimney')
  pressOnThePlan({ x: 9790, y: 3500 }, { x: 12_000, y: 4890 })
}

export async function buildTheTestBuilding(): Promise<void> {
  await setUpTheProject()
  await drawTheWallsOfBothFloors()
  await tagTheCourtyard()
  await placeTheBaysAndTheGardenWindow()
  await drawTheRoofsOfTheUpperStory()
  await drawTheRoofsOfTheGroundFloor()
  await drawThePorches()
  await placeTheChimneyStacks()
}
