import { PLAN_ENTITIES_LABEL } from './proxy-listbox'

const SELECTED_PROXY_SELECTOR = `[role="listbox"][aria-label="${PLAN_ENTITIES_LABEL}"] [aria-selected="true"]`

/** Puts the focus on the plan, on the proxy of the selected element, for a tool armed from the keyboard. */
export function focusSelectedProxy(): void {
  document.querySelector<HTMLElement>(SELECTED_PROXY_SELECTOR)?.focus()
}
