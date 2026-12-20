const SELECTED_PROXY_SELECTOR =
  '[role="listbox"][aria-label="Plan entities"] [aria-selected="true"]'

/** Puts the focus on the plan, on the proxy of the selected element, for a tool armed from the keyboard. */
export function focusSelectedProxy(): void {
  document.querySelector<HTMLElement>(SELECTED_PROXY_SELECTOR)?.focus()
}
