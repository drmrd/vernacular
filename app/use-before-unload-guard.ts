import { useEffect, useSyncExternalStore } from 'react'
import type { DocumentHandle, EditorSession, SaveStatus } from '../session'

function warnBeforeUnload(event: BeforeUnloadEvent): void {
  event.preventDefault()
  // Legacy cross-browser beforeunload idiom: a truthy returnValue is still
  // required alongside preventDefault to trigger the native leave prompt in
  // some browsers, so the TypeScript "deprecated" hint here is intentional.
  event.returnValue = true
}

/**
 * Warns the browser before the tab unloads while `armed` is true, so a
 * refresh or close prompts the native leave warning. The listener is removed
 * when `armed` turns false and on unmount, so it never leaks across sessions.
 */
export function useBeforeUnloadGuard(armed: boolean): void {
  useEffect(() => {
    if (!armed) {
      return
    }

    window.addEventListener('beforeunload', warnBeforeUnload)

    return () => {
      window.removeEventListener('beforeunload', warnBeforeUnload)
    }
  }, [armed])
}

/**
 * Warns while a change in progress is open, such as a typed measure before Enter: the plan can show
 * it and no save writes it. The session is asked as the page is left, because a change that comes
 * back to where it began ends with no word to the subscribers.
 */
function useChangeInProgressGuard(session: EditorSession): void {
  useEffect(() => {
    const warnWhileOpen = (event: BeforeUnloadEvent): void => {
      if (session.getProject() !== session.getCommittedProject()) warnBeforeUnload(event)
    }
    window.addEventListener('beforeunload', warnWhileOpen)
    return () => window.removeEventListener('beforeunload', warnWhileOpen)
  }, [session])
}

/** The save status of the handle, read again each time it changes. */
export function useSaveStatus(handle: DocumentHandle): SaveStatus {
  return useSyncExternalStore(handle.subscribe, handle.saveStatus)
}

/**
 * Arms the leave warning while the project is not stored beyond this tab: from the first moment
 * while the handle is not durable, whatever its save status, and while a durable handle has a save
 * that waits or a save that failed. A durable handle that is saved does not arm it, and a change in
 * progress warns on its own.
 */
export function useLeaveWarningGuard(handle: DocumentHandle): void {
  const status = useSaveStatus(handle)
  useBeforeUnloadGuard(!handle.durable || status === 'pending' || status === 'error')
  useChangeInProgressGuard(handle.session)
}
