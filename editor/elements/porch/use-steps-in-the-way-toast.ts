import { useEffect } from 'react'
import { useEditorSession } from '../../../bridge'
import { HOUSE_SOLID_NAMES } from '../../../core'
import { useNotifications } from '../../design-system'
import { followStepsInTheWay } from './follow-steps-in-the-way'

// One id for the message, so that a newer one replaces the one before it.
const STEPS_IN_THE_WAY_TOAST_ID = 'steps-in-the-way'

/** Says in a toast which part of the house an edit made porch steps run into. */
export function useStepsInTheWayToast(): void {
  const session = useEditorSession()
  const { warning } = useNotifications()
  useEffect(
    () =>
      followStepsInTheWay(session, ({ kind }) => {
        warning(`The porch steps now run into ${HOUSE_SOLID_NAMES[kind]}.`, {
          id: STEPS_IN_THE_WAY_TOAST_ID,
        })
      }),
    [session, warning],
  )
}
