import { useThree } from '@react-three/fiber'

/** Asks the on-demand canvas to draw one more frame; call it after a change the view must show. */
export function useRequestFrame(): () => void {
  return useThree((state) => state.invalidate)
}
