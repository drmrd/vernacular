import { useCallback, useEffect } from 'react'
import { useNotifications } from '../design-system'
import type { NotifyUser } from './notify-user'
import { UNDERLAY_IMAGE_MESSAGES } from './use-resolve-underlays'

/**
 * Reports an underlay image that does not come back, and takes the notice away when the editor of
 * the project unmounts. Each message is its own notice id, so it stands at most once.
 */
export function useUnderlayImageNotice(): NotifyUser {
  const { error, dismiss } = useNotifications()
  useEffect(() => () => UNDERLAY_IMAGE_MESSAGES.forEach(dismiss), [dismiss])
  return useCallback((message) => void error(message, { id: message }), [error])
}
