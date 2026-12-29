import type { Project } from '../../core'
import { callGuardedAsync } from '../guarded-call'
import { type HandOver, internalsOf } from '../handle/handle-internals'
import type { DocumentHandle, ReadFailed } from '../handle/handle-types'

/** What the user reads when a restore lacks room for the copy or for the save after it. */
export const STORED_PROJECT_NOT_KEPT =
  'The saved project could not be copied to its backups first, so nothing was replaced. The storage may be full.'

const NOT_KEPT: ReadFailed = {
  ok: false,
  failure: { kind: 'storage-unavailable', message: STORED_PROJECT_NOT_KEPT },
}

/**
 * Hands the open project over, and as its last step copies the stored project to the backups. For
 * a project that the store holds, the step first writes the restored project as the session-start
 * snapshot. That file holds the room of the save after the hand-over, which releases it when it
 * lacks room. A save of the open project can remove the file while the copy is written, so the step
 * makes sure of it again after the copy. When the hand-over fails, a file that this call wrote is
 * removed. A copy or a file that cannot be written gives the fixed failure; a write of the open
 * project that failed gives the hand-over as it is.
 */
export async function handOverWithStoredKept(
  current: DocumentHandle,
  restored: Project,
): Promise<HandOver | ReadFailed> {
  const { snapshots } = current
  const { handOver, request, store, stored } = internalsOf(current)
  let wroteReserve = false
  let notKept = false

  const holdRoomOfNextSave = async (): Promise<void> => {
    // The write before the last step can be the first save of the project, so the answer is read here.
    if (stored() && (await snapshots.reserveSessionStart(restored))) {
      wroteReserve = true
    }
  }

  const keepStored = async (): Promise<void> => {
    try {
      await holdRoomOfNextSave()
      await store.keepBeforeRestore(request.id)
      await holdRoomOfNextSave()
    } catch (error) {
      console.error(error)
      notKept = true
      throw error
    }
  }

  const handedOver = await handOver(keepStored)
  if (!handedOver.ok && wroteReserve) {
    await callGuardedAsync(() => snapshots.releaseSessionStart())
  }
  return notKept ? NOT_KEPT : handedOver
}
