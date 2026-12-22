import { ARMED_TOOL_CONTROL_ATTRIBUTE } from './keyboard-guard'

const PRESSED_ARMED_TOOL_CONTROL_SELECTOR = `[${ARMED_TOOL_CONTROL_ATTRIBUTE}][aria-pressed="true"]`

/** The pressed control that armed the tool now armed, which takes the focus back once the tool is done. */
export function pressedArmedToolControl(): HTMLElement | undefined {
  return document.querySelector<HTMLElement>(PRESSED_ARMED_TOOL_CONTROL_SELECTOR) ?? undefined
}
