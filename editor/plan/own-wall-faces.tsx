import type { SurfaceRef } from '../../core'
import { Button } from '../design-system'
import { FinishStatus } from './finish-status'

export interface OwnWallFacesProps {
  /** The whole wall sides that have a finish of their own. Absent while no walls are shown. */
  faces: readonly SurfaceRef[] | undefined
  onReset: (faces: readonly SurfaceRef[]) => void
}

function ownWallFacesLine(count: number): string {
  if (count === 0) return ''
  return count === 1
    ? '1 wall face keeps its own finish.'
    : `${count} wall faces keep their own finish.`
}

/** How one wall gets a finish of its own, how many wall faces keep one, and the button that takes it
 *  off them. It is rendered for every surface, because its status line has to stay on the page. */
export function OwnWallFaces({ faces, onReset }: OwnWallFacesProps) {
  return (
    <>
      {faces && (
        <p className="finish-section__hint">For one wall, select the wall and choose This wall.</p>
      )}
      <FinishStatus text={ownWallFacesLine(faces?.length ?? 0)} />
      {faces && faces.length > 0 && <Button onClick={() => onReset(faces)}>Reset them</Button>}
    </>
  )
}
