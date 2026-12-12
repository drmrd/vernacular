export type { BuildSceneOptions, SceneRoot } from './scene/build-scene'
export { buildScene } from './scene/build-scene'
export type { EdgeOverlayOptions } from './scene/edge-overlay'
export { buildFurnitureMassing } from './scene/furniture-builder'
export { buildFurnitureModelGroup, parseFurnitureModel } from './scene/furniture-model'
export { disposeObject, markCacheHeld, releaseCachedObject } from './scene/dispose-object'
export {
  assembleFloorRoot,
  buildFurnitureSubgroup,
  buildOpeningSubgroup,
  buildRoomSubgroup,
  buildWallSubgroup,
} from './scene/floor-subgroups'
export {
  addGroundPlane,
  groundExtent,
  groundPlaneDrawsWith,
  isGroundPlane,
  GRADE_ELEVATION_MM,
} from './scene/ground-plane'
export { applyOpeningMotion, applyOpeningPose } from './scene/opening-motion'
export { sceneBounds } from './scene/scene-bounds'
export { isGlassPane, markShadowCasters } from './scene/shadow-casters'
export type { OrbitController } from './scene/orbit-controls'
export { createOrbitController } from './scene/orbit-controls'
export type { ScenePick, ScenePickAt } from './scene/pick-scene'
export { pickScene, pickSceneAt } from './scene/pick-scene'
export type { EntityScreenPosition } from './scene/entity-screen-positions'
export { entityScreenPositions } from './scene/entity-screen-positions'
export { createSelectionOutlineGroup, reconcileSelectionOutline } from './scene/selection-outline'
export { AIM_OUTLINE_COLOR, createAimOutlineGroup, reconcileAimOutline } from './scene/aim-outline'
export type { NearWallTarget } from './scene/near-wall-transparency'
export {
  cameraFacesWallOutside,
  prepareNearWallTransparency,
  restoreNearWallTransparency,
  restoreUnenrolledNearWallTargets,
  updateNearWallTransparency,
} from './scene/near-wall-transparency'
export type { NearWallEnrollmentEntities } from './scene/near-wall-transparency-enrollment'
export { enrollNearWallTargets } from './scene/near-wall-transparency-enrollment'
export type { LightingProvider } from './lighting/lighting-provider'
export { SolarLightingProvider } from './lighting/solar-lighting-provider'
export { SHADOW_MAP_SIZE } from './lighting/lighting-rig'
export type { RenderBackend } from './renderer/detect-backend'
export { detectRenderBackend } from './renderer/detect-backend'
export type { SceneRendererFactory, SceneRendererOptions } from './renderer/create-renderer'
export { loadSceneRendererFactory } from './renderer/create-renderer'
export { releaseSceneRenderer } from './renderer/release-renderer'
export type { AnimationLoopRenderer } from './renderer/draw-on-next-renderer-frame'
export { drawOnNextRendererFrame } from './renderer/draw-on-next-renderer-frame'
export { applyToneMappingOperator } from './renderer/tone-mapping'
export type { RenderedPixelReader } from './renderer/sample-rendered-color'
export {
  SAMPLE_RADIUS_PX,
  createCanvasPixelReader,
  sampleRenderedColor,
} from './renderer/sample-rendered-color'
export type { MaterialProvider, SurfaceRole } from './materials/material-provider'
export { NeutralMaterialProvider } from './materials/neutral-material-provider'
export type { SurfaceMaterialOptions } from './materials/surface-material-provider'
export { PhysicalMaterialProvider } from './materials/physical-material-provider'
export type { SurfaceImage, SurfaceImages } from './materials/surface-image'
export type { AmbientOcclusionParams } from './postprocessing/ambient-occlusion-params'
export {
  AO_DEFAULT_PARAMS,
  ambientOcclusionParamsFor,
} from './postprocessing/ambient-occlusion-params'
export type { AmbientOcclusionPipeline } from './postprocessing/render-scene-frame'
export { renderSceneFrame } from './postprocessing/render-scene-frame'
export { buildAmbientOcclusionPipeline } from './postprocessing/ambient-occlusion'
export type {
  ImageBitmapDecoder,
  ImageTextureOptions,
  TextureAppearance,
} from './loaders/image-texture-loader'
export {
  decodeImageTexture,
  disposeImageTexture,
  ImageTextureDecodeError,
} from './loaders/image-texture-loader'
export type { FramedScene, FramingBoxes } from './scene-view/framed-scene'
export { buildFramedScene, refreshGroundPlane } from './scene-view/framed-scene'
export type { FramedSceneReconciler } from './scene-view/framed-scene-reconciler'
export { createFramedSceneReconciler } from './scene-view/framed-scene-reconciler'
export type { FurnitureModelLookup } from './scene-view/furniture-element-builder'
export { buildFloorBuild } from './scene-view/floor-build'
export type { SceneExtent, SceneView, SceneViewInput } from './scene-view/scene-view'
export { createSceneView } from './scene-view/scene-view'
export type { ElementBuilder, FloorBuildContext, KindBuild } from './scene-view/element-builder'
export { SKIP_EDGE_OVERLAY } from './scene-view/element-builder'
export { BUILTIN_ELEMENT_BUILDERS } from './scene-view/builtin-builders'
export { furnitureBuilder } from './scene-view/furniture-element-builder'
export { openingBuilder } from './scene-view/opening-element-builder'
export { roomBuilder } from './scene-view/room-element-builder'
export { wallBuilder } from './scene-view/wall-element-builder'
export type { PerNodeBuilderSpec } from './scene-view/per-node-builder'
export { perNodeBuilder } from './scene-view/per-node-builder'
export type { ElementBuilderRegistry } from './scene-view/element-builder-registry'
export { createElementBuilderRegistry } from './scene-view/element-builder-registry'
