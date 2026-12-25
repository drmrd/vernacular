import type { FramedScene } from '../../engine'
import { OrbitCameraControls } from './orbit-camera-controls'
import { FrameCamera, PresetCamera, type DoorwayStand } from './scene-camera-effects'
import { orbitPivot } from './scene-camera-seed'
import { SceneDepthRange } from './scene-depth-range'
import { useEntrySide } from './use-entry-side'
import { useFrontDirection } from './use-front-direction'
import type { SceneNavigationState } from './use-scene-navigation'
import { WalkCameraControls } from './walk-camera-controls'

export interface SceneCameraRigProps {
  nav: SceneNavigationState
  framed: FramedScene
  doorway: DoorwayStand | null
}

// The camera behaviors of the live canvas, grouped because they all steer the one default
// camera: the automatic model framing, the preset applier, the depth range, and the orbit and
// walk controls. The depth range comes after the framing and the presets, whose poses carry
// planes of their own, so that its planes hold. The framing and the presets frame from the
// project front and the entry side. The navigation state decides which control is active and
// whether the user has taken over from the automatic framing. The orbit pivot follows the
// framing until the user steers; after that only an applied preset moves it, so a rebuild of
// the scene leaves a panned pivot alone.
export function SceneCameraRig({ nav, framed, doorway }: SceneCameraRigProps) {
  const { root, pose } = framed
  const front = useFrontDirection()
  const side = useEntrySide()
  return (
    <>
      <FrameCamera boxes={framed} active={!nav.userControlled} front={front} side={side} />
      <PresetCamera
        request={nav.presetRequest}
        boxes={framed}
        doorway={doorway}
        front={front}
        side={side}
        onApplied={nav.notePresetApplied}
      />
      <SceneDepthRange bounds={framed.bounds} walking={nav.mode === 'walk'} />
      <OrbitCameraControls
        enabled={nav.mode === 'orbit'}
        initialTarget={nav.savedCamera?.orbitTarget ?? pose.target}
        target={orbitPivot({
          userControlled: nav.userControlled,
          presetPose: nav.presetPose,
          framedPose: pose,
        })}
        onUserControl={nav.markUserControlled}
        onLeave={nav.noteCameraLeft}
      />
      <WalkCameraControls
        enabled={nav.mode === 'walk'}
        onUserControl={nav.markUserControlled}
        root={root}
        savedWalkPose={nav.walkPose}
        onWalkPose={nav.noteWalkPose}
        storedOpenDoorIds={nav.openDoorIds}
        onOpenDoors={nav.noteOpenDoors}
        aimGuide={nav.aimGuide}
      />
    </>
  )
}
