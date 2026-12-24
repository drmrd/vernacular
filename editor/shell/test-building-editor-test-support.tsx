import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event'
import {
  ActiveFloorProvider,
  createActiveFloorStore,
  createSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
} from '../../bridge'
import { createEmptyProject, createFloor, type Point, type Project } from '../../core'
import { createEditorSession } from '../../session/testing'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { canvasOfPlan } from '../plan/plan-pointer-test-support'
import { DEFAULT_PLAN_SCALE, worldToScreen } from '../plan/viewport'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { EditorShell } from './editor-shell'

// Checking the pointer events of every ancestor before each click takes most of the time of a build.
const user = userEvent.setup({ delay: null, pointerEventsCheck: PointerEventsCheckLevel.Never })

// The whole editor over a new project, and the gestures of a person at it. Each one goes through a
// control of the shell or a pointer event on the plan, and none sends a command itself. After each
// one the refusals in view are noted, because the next gesture can take them away again.

let refusalsNoted: string[] = []

function noteRefusals(gesture: string): void {
  const notices = document.querySelectorAll('.plan-overlay__refusal, [role="alert"]')
  for (const { textContent } of notices) {
    if (textContent) refusalsNoted.push(`${gesture}: ${textContent}`)
  }
  for (const field of document.querySelectorAll('[aria-invalid="true"]')) {
    refusalsNoted.push(`${gesture}: ${field.id} takes no such value`)
  }
}

/** A new project as the app starts it, but for its period, which no control sets yet (#1702). */
function newVictorianProject(): Project {
  const project = createEmptyProject({
    name: 'Test building',
    units: 'imperial',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  return { ...project, floors: [createFloor('Ground')] }
}

interface OpenEditor {
  readonly project: () => Readonly<Project>
  /** Each refusal shown since the editor opened, after the gesture that it answers. */
  readonly refusals: () => readonly string[]
}

export function openTheEditorOnANewProject(): OpenEditor {
  refusalsNoted = []
  const session = createEditorSession(newVictorianProject())
  const activeFloor = createActiveFloorStore(session.getProject().floors[0]?.id ?? null)
  render(
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={createSelectionStore()}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider>
                <EditLayerProvider>
                  <EditorShell saveStatus="idle" />
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>,
  )
  return { project: () => session.getProject(), refusals: () => refusalsNoted }
}

export async function pressButton(name: string | RegExp): Promise<void> {
  await user.click(screen.getByRole('button', { name }))
  noteRefusals(`press ${name}`)
}

/** Presses a button of the named group, where another group may have one of the same name. */
export async function pressButtonIn(group: string, name: string): Promise<void> {
  await user.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name }))
  noteRefusals(`press ${name}`)
}

export async function tickIn(group: string, name: string): Promise<void> {
  const box = within(screen.getByRole('group', { name: group })).getByRole('checkbox', { name })
  if (!(box as HTMLInputElement).checked) await user.click(box)
  noteRefusals(`tick ${name}`)
}

export async function choose(field: string, option: string): Promise<void> {
  await user.selectOptions(screen.getByLabelText(field), option)
  noteRefusals(`choose ${option}`)
}

/** Replaces the text of a field and presses Enter in it. */
export async function typeInto(field: string, text: string): Promise<void> {
  const input = screen.getByLabelText(field)
  await user.clear(input)
  await user.type(input, `${text}{Enter}`)
  noteRefusals(`type ${text} into ${field}`)
}

/** Takes the focus off the control pressed last, which would own the keys the plan reads. */
function leaveTheControl(): void {
  act(() => (document.activeElement as HTMLElement | null)?.blur())
}

export async function chooseTool(name: string): Promise<void> {
  await user.click(screen.getByRole('radio', { name }))
  noteRefusals(`choose the ${name} tool`)
  leaveTheControl()
}

export async function setSnapping(on: boolean): Promise<void> {
  await pressButton(/^Snap( off)?$/)
  const master = screen.getByRole('checkbox', { name: 'Snapping' }) as HTMLInputElement
  if (master.checked !== on) await user.click(master)
  await pressButton(/^Snap( off)?$/)
  leaveTheControl()
}

/** A move to each plan point in turn, with a press and a release there. */
export function pressOnThePlan(...points: readonly Point[]): void {
  const canvas = canvasOfPlan()
  for (const point of points) {
    const { x, y } = worldToScreen(point, { scale: DEFAULT_PLAN_SCALE })
    const at = { bubbles: true, clientX: x, clientY: y, button: 0 }
    fireEvent(canvas, new MouseEvent('pointermove', { ...at, buttons: 0 }))
    fireEvent(canvas, new MouseEvent('pointerdown', { ...at, buttons: 1 }))
    fireEvent(canvas, new MouseEvent('pointerup', { ...at, buttons: 0 }))
    noteRefusals(`press the plan at ${point.x}, ${point.y}`)
  }
}

/** The names of the elements of the shown floor that match, as the list beside the plan reads them. */
export function elementNames(name: RegExp): string[] {
  return screen
    .getAllByRole('option', { name })
    .map((option) => option.getAttribute('aria-label') ?? '')
}

/** Selects an element by its name in the list beside the plan, from the keyboard. */
export async function selectElement(name: string | RegExp): Promise<void> {
  act(() => screen.getByRole('option', { name }).focus())
  await user.keyboard('{Enter}')
  noteRefusals(`select ${name}`)
}

export async function pressEnterOnThePlan(): Promise<void> {
  await user.keyboard('{Enter}')
  noteRefusals('press Enter')
}
