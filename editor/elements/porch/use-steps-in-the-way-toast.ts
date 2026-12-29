import { useEffect } from 'react'
import { useEditorSession } from '../../../bridge'
import { HOUSE_SOLID_NAMES } from '../../../core'
import { useNotifications } from '../../design-system'
import { followStepsInTheWay } from './follow-steps-in-the-way'

/** Says in a toast which part of the house an edit made porch steps run into. */
export function useStepsInTheWayToast(): void {
  const session = useEditorSession()
  const { warning, dismiss } = useNotifications()
  useEffect(() => {
    let takeAway = () => {}
    const stopFollowing = followStepsInTheWay(session, ({ kind }) => {
      // Each meeting gets a new toast, so that it is announced even when it reads the same.
      // The old one goes first, or it could push another toast out of the stack.
      takeAway()
      const id = warning(`The porch steps now run into ${HOUSE_SOLID_NAMES[kind]}.`)
      takeAway = () => dismiss(id)
    })
    return () => {
      stopFollowing()
      takeAway()
    }
  }, [session, warning, dismiss])
}
