import type { ProjectSnapshots } from '../../storage'

/**
 * Sets the newest readable crash copy aside as the recovered copy and says whether that worked. A
 * failure goes to the console once. It never rejects.
 */
export async function setAsideRecoveredCopy(snapshots: ProjectSnapshots): Promise<boolean> {
  try {
    await snapshots.setAsideRecoveredCopy()
    return true
  } catch (error) {
    console.error(error)
    return false
  }
}
