import type { RuleBreak } from '../../core'
import { callGuarded } from '../guarded-call'
import type { SaveReport } from '../../storage'
import type { HandleNotice } from './handle-types'
import { openedFromSecondFile, type OpenedProject } from './read-for-open'

/** The notices of one handle: each kind is raised once and delivered once. */
export interface HandleNotices {
  /** Delivers the notice to every listener now, or holds it for the next listener. */
  raise(notice: HandleNotice): void
  /** Adds a listener, and gives it every held notice before this returns. */
  onNotice(listener: (notice: HandleNotice) => void): () => void
}

type NoticeListener = (notice: HandleNotice) => void

function deliver(listener: NoticeListener, notice: HandleNotice): void {
  callGuarded(() => listener(notice))
}

/** Notices with no listener yet and no notice raised. */
export function createHandleNotices(): HandleNotices {
  const listeners = new Set<NoticeListener>()
  const raised = new Set<HandleNotice>()
  let held: HandleNotice[] = []

  return {
    raise(notice) {
      if (raised.has(notice)) {
        return
      }
      raised.add(notice)
      if (listeners.size === 0) {
        held.push(notice)
        return
      }
      for (const listener of [...listeners]) {
        deliver(listener, notice)
      }
    },
    onNotice(listener) {
      listeners.add(listener)
      const toDeliver = held
      held = []
      for (const notice of toDeliver) {
        deliver(listener, notice)
      }
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/** What an open found out about the project beside the read. */
interface OpenFindings {
  readonly recoveryCopyKept: boolean | undefined
  readonly ruleBreaks: readonly RuleBreak[]
}

/** Raises the notices that what an open found calls for. */
export function raiseOpenNotices(
  notices: HandleNotices,
  opened: OpenedProject,
  { recoveryCopyKept, ruleBreaks }: OpenFindings,
): void {
  if (opened.savedByNewerBuild) {
    notices.raise('saved-by-newer-build')
  }
  if (openedFromSecondFile(opened)) {
    notices.raise('saved-in-second-file')
  }
  if (recoveryCopyKept === true) {
    notices.raise('recovery-copy-kept')
  }
  if (opened.floorIdsReplaced === true) {
    notices.raise('floor-id-replaced')
  }
  if (ruleBreaks.length > 0) {
    notices.raise('breaks-rules')
  }
}

/** The listener that raises the notices that each store save calls for. */
export function reportNoticesTo(notices: HandleNotices): (report: SaveReport) => void {
  return (report) => {
    if (report.faults.length > 0) {
      notices.raise('saved-with-faults')
    }
    if (report.secondFile !== undefined) {
      notices.raise('saved-in-second-file')
    }
    if (report.graftDropped !== undefined) {
      notices.raise('unreadable-file-replaced')
    }
  }
}
