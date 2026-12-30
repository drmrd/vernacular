import { act } from '@testing-library/react'
import { createElement, Fragment, type ReactNode } from 'react'
import { createUnderlay, placeUnderlay, type Point } from '../../core'
import { useActiveTool, type ActiveToolValue } from '../tools/active-tool-context'
import { useFurniturePlacement, type FurniturePlacementValue } from './furniture-placement-context'
import { GROUND, mountDragPlan } from './plan-drag-test-support'
import type { PressOptions } from './plan-pointer-test-support'
import { useUnderlay, type UnderlayContextValue } from './use-underlay'

export interface Shell {
  furniture?: FurniturePlacementValue
  underlay?: UnderlayContextValue
  tools?: ActiveToolValue
}

/** Built with `createElement`, as `PlanProbe` is, so that this module exports no component. */
function ShellProbe({ shell }: { shell: Shell }): null {
  shell.furniture = useFurniturePlacement()
  shell.underlay = useUnderlay()
  shell.tools = useActiveTool()
  return null
}

/**
 * The invented plan of `mountDragPlan` under the tool of that id, with the shell values that a
 * test reaches for, and `beside` mounted next to the plan.
 */
export function mountPlanWith(tool: string, beside?: ReactNode) {
  const shell: Shell = {}
  const plan = mountDragPlan('furniture', {
    beside: createElement(Fragment, null, createElement(ShellProbe, { shell }), beside),
  })
  plan.changeTool(tool)
  const click = (at: Point, options: PressOptions = {}): void => {
    plan.pressDown(at, options)
    plan.release(at, options)
  }
  return { ...plan, shell, click }
}

export type CalibrationPlan = ReturnType<typeof mountPlanWith>

/** Places an image of 400 by 400 pixels on the ground floor and returns its underlay id. */
export function placeSketch(plan: CalibrationPlan): string {
  const underlay = createUnderlay({
    image: { scope: 'project', contentHash: 'sha256-sketch' },
    width: 400,
    height: 400,
  })
  act(() => {
    plan.session.dispatch(placeUnderlay(GROUND, underlay))
  })
  return underlay.id
}

/** Arms a calibration of an underlay against a known distance, as the underlay panel does. */
export function armImage(plan: CalibrationPlan, underlayId: string, knownDistance: string): void {
  act(() => plan.shell.underlay!.startCalibration(underlayId))
  act(() => plan.shell.underlay!.setKnownDistance({ text: knownDistance }))
}

/** The first underlay of the ground floor, as the project holds it now. */
export function sketchOf(plan: CalibrationPlan) {
  return plan.project().floors[0]!.underlays[0]!
}

/** Arms a calibration of a new underlay against a known distance, and reads its scale. */
export function armCalibration(plan: CalibrationPlan, knownDistance: string): () => number {
  armImage(plan, placeSketch(plan), knownDistance)
  return () => sketchOf(plan).placement.millimetersPerPixel
}
