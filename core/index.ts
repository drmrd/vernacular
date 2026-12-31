/* eslint-disable max-lines --
 * Public barrel: a flat aggregation of the core package's public re-exports. It
 * grows with the API surface (five parallel foundation tracks now contribute to
 * it), and the per-file line cap is not a meaningful constraint on a file that is
 * nothing but re-export statements. */
export type {
  Chimney,
  Dimension,
  Extensions,
  Floor,
  FurnitureFit,
  FurnitureFootprint,
  FurnitureInstance,
  Opening,
  OpeningOrientation,
  PeriodId,
  Point,
  Project,
  ProjectMeta,
  RoomOverride,
  RoomPurposeId,
  SchemaVersion,
  Stair,
  StairConnection,
  StairRunType,
  StyleId,
  StyleTag,
  Underlay,
  UnderlayKind,
  UnderlayPlacement,
  UnderlaySource,
  UnitSystem,
  Wall,
} from './model/types'
export { DEFAULT_FURNITURE_FIT, isFurnitureFit } from './model/furniture-fit'
export type {
  NewChimneyOptions,
  NewDimensionOptions,
  NewFloorOptions,
  NewFurnitureOptions,
  NewOpeningOptions,
  NewProjectOptions,
  NewStairOptions,
  NewUnderlayOptions,
  NewWallOptions,
} from './model/factories'
export {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CEILING_HEIGHT_MM,
  DEFAULT_CHIMNEY_DEPTH_MM,
  DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM,
  DEFAULT_CHIMNEY_WIDTH_MM,
  DEFAULT_FURNITURE_FOOTPRINT_MM,
  DEFAULT_FURNITURE_HEIGHT_MM,
  DEFAULT_OPENING_HEIGHT_MM,
  DEFAULT_OPENING_WIDTH_MM,
  DEFAULT_STAIR_LENGTH_MM,
  DEFAULT_STAIR_WIDTH_MM,
  DEFAULT_UNDERLAY_MM_PER_PIXEL,
  DEFAULT_WALL_THICKNESS_MM,
  createChimney,
  createDimension,
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createOpening,
  createStair,
  createUnderlay,
  createWall,
} from './model/factories'
export type { AssetReference, AssetScope } from './model/asset-reference'
export {
  formatAssetReference,
  isSameAssetReference,
  parseAssetReference,
} from './model/asset-reference'
export type { Rejection } from './model/rejection'
export { openingHeadIsAboveWall } from './model/opening-length-rules'
export { ruleBreaksOf, type RuleBreak } from './model/rule-breaks-of'
export { floorAbove, floorAboveOf, floorBelow, floorBelowOf } from './model/floor-above'
export { storyHeightUpTo } from './model/story-height'
export { isBlankName } from './model/name-rules'
export { WALL_THICKNESS_FROM_PROFILE_MESSAGE } from './model/wall-rules'
export { UNDERLAY_OPACITY_RANGE } from './model/underlay-rules'
export { furnitureFootprintCorners } from './model/furniture-footprint'
export {
  defaultBasementName,
  ordinalLabel,
  planBasement,
  planUpperFloor,
} from './model/floor-placement'
export type { PlannedFloor } from './model/floor-placement'
export {
  clampOpeningMove,
  clampOpeningResizeJamb,
  clampOpeningWidth,
  openingOverlapRejection,
  openingWouldOverlap,
} from './model/opening-overlap'
export type {
  AssetFootprint,
  AssetResolution,
  MissingAsset,
  ResolvedAsset,
  ScopeKind,
} from './assets/asset-resolution'
export {
  SCOPE_PRECEDENCE,
  missingAsset,
  orderScopesByPrecedence,
  resolvedAsset,
} from './assets/asset-resolution'
export type {
  AssetDescription,
  ColorSpaceName,
  MediaType,
  ModelDescription,
  TextureDescription,
  TextureMediaType,
} from './assets/asset-description'
export {
  assetFileName,
  isModelAsset,
  isTextureAsset,
  packAssetMediaType,
} from './assets/asset-description'
export type { AssetKind, PackValidationResult } from './assets/pack-manifest'
export { ASSET_KINDS, validatePackManifest } from './assets/pack-manifest'
export type {
  NamedFile,
  ReadablePackAsset,
  ReadablePackManifest,
} from './assets/pack-manifest-shape'
export { namedFiles, readPackManifest } from './assets/pack-manifest-shape'
export type { LibraryItem } from './assets/library-item'
export type { PackTextFile } from './assets/store-paths'
export { CATALOG_FILE, blobPath, manifestPath, packTextPath } from './assets/store-paths'
export type { Registry, RegistryEntry } from './registries/registry'
export { createRegistry, getEntry, mergeRegistries } from './registries/registry'
export type { Finish } from './registries/finishes'
export { FINISH_REGISTRY_VERSION, builtinFinishes } from './registries/finishes'
export type { FloorPattern } from './registries/floor-patterns'
export { FLOOR_PATTERN_REGISTRY_VERSION, builtinFloorPatterns } from './registries/floor-patterns'
export type { CladdingMaterial, CladdingPattern } from './registries/claddings'
export {
  CLADDING_PATTERN_REGISTRY_VERSION,
  builtinCladdingPatterns,
  builtinMasonryCladdings,
} from './registries/claddings'
export type {
  InteriorWallCovering,
  InteriorWallMaterial,
} from './registries/interior-wall-coverings'
export {
  INTERIOR_WALL_COVERING_REGISTRY_VERSION,
  builtinInteriorWallCoverings,
} from './registries/interior-wall-coverings'
export type { NamedBrickSize } from './registries/brick-sizes'
export { DEFAULT_BRICK_SIZE, builtinBrickSizes } from './registries/brick-sizes'
export type { SurfacePattern } from './registries/surface-patterns'
export {
  builtinSurfacePatterns,
  patternFamilyFor,
  takesCladding,
  treatmentForPattern,
} from './registries/surface-patterns'
export { ROOFING_PATTERN_REGISTRY_VERSION, builtinRoofingPatterns } from './registries/roofing'
export type { BayDefaults, BayForm, BayPreset, BayType } from './registries/bay-types'
export {
  BAY_TYPE_REGISTRY_VERSION,
  DEFAULT_BAY_JAMB_MM,
  builtinBayTypes,
} from './registries/bay-types'
export type { PorchPreset } from './registries/porch-presets'
export {
  PORCH_PRESET_REGISTRY_VERSION,
  builtinPorchPresets,
  porchPresetFor,
} from './registries/porch-presets'
export type { RoofPreset } from './registries/roof-presets'
export type { TwoPlaneRoofPreset, TwoPlaneRoofPresets } from './registries/two-plane-roof-presets'
export {
  TWO_PLANE_ROOF_PRESET_REGISTRY_VERSION,
  builtinTwoPlaneRoofPresets,
  twoPlaneRoofPresetFor,
} from './registries/two-plane-roof-presets'
export {
  ROOF_PRESET_REGISTRY_VERSION,
  builtinRoofPresets,
  roofPresetFor,
} from './registries/roof-presets'
export type { GutterLinerEntry } from './registries/gutter-liners'
export {
  GUTTER_LINER_REGISTRY_VERSION,
  builtinGutterLiners,
  gutterLinerFor,
} from './registries/gutter-liners'
export type { BoxGutterPreset } from './registries/box-gutter-presets'
export {
  BOX_GUTTER_PRESET_REGISTRY_VERSION,
  boxGutterPresetFor,
  builtinBoxGutterPresets,
} from './registries/box-gutter-presets'
export type { SillOrLintelPart, SillOrLintelSizes } from './registries/sills-and-lintels'
export {
  SILL_AND_LINTEL_REGISTRY_VERSION,
  builtinSillsAndLintels,
  stoneSizesFor,
} from './registries/sills-and-lintels'
export type { PorchMaterialEntry, PorchMaterialId } from './registries/porch-materials'
export {
  DEFAULT_PORCH_MATERIAL_ID,
  PORCH_MATERIAL_REGISTRY_VERSION,
  builtinPorchMaterials,
  porchMaterialFor,
} from './registries/porch-materials'
export type { TrimCategory, TrimProfile, TrimProfileShape } from './registries/trim-profiles'
export { TRIM_PROFILE_REGISTRY_VERSION, builtinTrimProfiles } from './registries/trim-profiles'
export type {
  ConstructionLayer,
  ConstructionProfile,
  ConstructionSystem,
} from './registries/construction-profiles'
export {
  CONSTRUCTION_PROFILE_REGISTRY_VERSION,
  builtinConstructionProfiles,
} from './registries/construction-profiles'
export type { Period } from './registries/periods'
export {
  PERIOD_REGISTRY_VERSION,
  UNSET_PERIOD,
  builtinPeriods,
  isDatedPeriod,
  periodLabel,
  periodName,
} from './registries/periods'
export type { Style, StyleCategory } from './registries/styles'
export { STYLE_REGISTRY_VERSION, builtinStyles } from './registries/styles'
export type { RoomPurpose } from './registries/room-purposes'
export {
  ROOM_PURPOSE_REGISTRY_VERSION,
  builtinRoomPurposes,
  isOpenToSkyPurpose,
} from './registries/room-purposes'
export type { BondCourse, BondStep, BondUnit, PatternMotif } from './patterns/pattern-motif'
export type { LaidBrick } from './patterns/bond-raster'
export { bondAtSize } from './patterns/bond-raster'
export type { PatternTiling } from './patterns/pattern-tiling'
export { motifUnitSize, patternTiling } from './patterns/pattern-tiling'
export type { PatternRaster } from './patterns/pattern-raster'
export {
  PATTERN_RASTER_MAX_SIZE,
  PATTERN_RASTER_SIZE,
  rasterPattern,
} from './patterns/pattern-raster'
export type { PatternSwatchRaster, PatternSwatchSize } from './patterns/pattern-swatch'
export { rasterPatternSwatch } from './patterns/pattern-swatch'
export { resolvePeriod } from './architecture-era/resolve-period'
export { resolveStyle } from './architecture-era/resolve-style'
export type {
  ElementCategory,
  ElementType,
  HingeEdge,
  OpeningFamily,
  OpeningTypeParameters,
  Plan2DSymbol,
  Scene3DReference,
  VoidContourKind,
} from './registries/element-types'
export {
  ELEMENT_TYPE_REGISTRY_VERSION,
  builtinElementTypes,
  openingTypeProjects,
} from './registries/element-types'
export type { OpeningKind } from './registries/opening-kind'
export {
  isMarkedDoor,
  openingKindOfType,
  openingTypeHasFill,
  openingTypeHasHingeSide,
} from './registries/opening-kind'
export { humanizeElementTypeId } from './registries/element-type-label'
export type { AssetDomain, AssetDomainCode, AssetTier } from './registries/asset-domains'
export {
  ASSET_DOMAIN_CODES,
  ASSET_DOMAIN_REGISTRY_VERSION,
  builtinAssetDomains,
  isAssetDomainCode,
  domainRank,
} from './registries/asset-domains'
export type { AssetCategory } from './registries/asset-categories'
export {
  ASSET_CATEGORY_REGISTRY_VERSION,
  builtinAssetCategories,
  categoriesOfDomain,
  defaultCategoryName,
} from './registries/asset-categories'
export type { CommandHandler, CommandOf } from './commands/command'
export type { ChangeSet } from './commands/change-set'
export { NO_CHANGES, isEmptyChangeSet, partChanged } from './commands/change-set'
export { projectChangeReader } from './commands/changes-between'
export { sameContentAtEveryDepth } from './commands/same-content'
export type { DispatchOutcome } from './commands/dispatch-outcome'
export { CommandRegistry } from './commands/command-registry'
export type { CommandRegistrar } from './commands/command-registry'
export type {
  ProjectCommand,
  ProjectCommandMap,
  ProjectCommandType,
} from './commands/project-command-map'
export type { DispatcherOptions } from './commands/dispatcher'
export { DEFAULT_MAX_HISTORY, Dispatcher } from './commands/dispatcher'
export type { HistoryEntry } from './commands/history-entry'
export type { OpenTransaction } from './commands/open-transaction'
export type {
  AddFloorParams,
  RemoveFloorParams,
  RenameFloorParams,
  RenameProjectParams,
  ReorderFloorParams,
  SetFloorCeilingHeightParams,
  SetFloorElevationParams,
  SetStoryHeightParams,
  SetFloorPeriodParams,
  SetFloorStyleParams,
  SetProjectPeriodParams,
  SetProjectStyleParams,
  SetUnitsParams,
} from './commands/handlers/project-commands'
export {
  ADD_FLOOR,
  REMOVE_FLOOR,
  RENAME_FLOOR,
  RENAME_PROJECT,
  REORDER_FLOOR,
  SET_FLOOR_CEILING_HEIGHT,
  SET_FLOOR_ELEVATION,
  SET_STORY_HEIGHT,
  SET_FLOOR_PERIOD,
  SET_FLOOR_STYLE,
  SET_PROJECT_PERIOD,
  SET_PROJECT_STYLE,
  SET_UNITS,
  addFloor,
  removeFloor,
  renameFloor,
  renameProject,
  reorderFloor,
  setFloorCeilingHeight,
  setFloorElevation,
  setStoryHeight,
  setFloorPeriod,
  setFloorStyle,
  setProjectPeriod,
  setProjectStyle,
  setUnits,
} from './commands/handlers/project-commands'
export { registerProjectCommands } from './commands/handlers/project-command-handlers'
export type {
  AddChimneyParams,
  ChimneyChanges,
  RemoveChimneyParams,
  SetChimneyParams,
} from './commands/handlers/chimney-commands'
export {
  ADD_CHIMNEY,
  REMOVE_CHIMNEY,
  SET_CHIMNEY,
  addChimney,
  registerChimneyCommands,
  removeChimney,
  setChimney,
} from './commands/handlers/chimney-commands'
export type {
  AddFinishRegionParams,
  FinishRegionChanges,
  NewFinishRegion,
  RemoveFinishRegionParams,
  ReorderFinishRegionParams,
  UpdateFinishRegionParams,
} from './commands/handlers/finish-region-commands'
export {
  ADD_FINISH_REGION,
  REMOVE_FINISH_REGION,
  REORDER_FINISH_REGION,
  UPDATE_FINISH_REGION,
  addFinishRegion,
  registerFinishRegionCommands,
  removeFinishRegion,
  reorderFinishRegion,
  updateFinishRegion,
} from './commands/handlers/finish-region-commands'
export type {
  AddRoofsParams,
  RemoveRoofParams,
  RoofParameters,
  SetRoofEdgeGuttersParams,
  SetRoofEdgeKindParams,
  SetRoofFormParams,
  SetRoofOutlineParams,
  SetRoofParametersParams,
} from './commands/handlers/roof-commands'
export {
  ADD_ROOFS,
  REMOVE_ROOF,
  SET_ROOF_EDGE_GUTTERS,
  SET_ROOF_EDGE_KIND,
  SET_ROOF_FORM,
  SET_ROOF_OUTLINE,
  SET_ROOF_PARAMETERS,
  addRoofs,
  removeRoof,
  roofParametersOf,
  roofParametersWithoutPlateHeight,
  setRoofEdgeGutters,
  setRoofEdgeKinds,
  setRoofForm,
  setRoofOutline,
  setRoofParameters,
} from './commands/handlers/roof-commands'
export { registerRoofCommands } from './commands/handlers/roof-command-handlers'
export type {
  AddPorchParams,
  AddPorchStepsParams,
  PorchParameters,
  RemovePorchParams,
  RemovePorchStepsParams,
  SetPorchOutlineParams,
  SetPorchParametersParams,
  SetPorchRoofFormParams,
  SetPorchRoofGuttersParams,
  SetPorchStepsParams,
} from './commands/handlers/porch-commands'
export {
  ADD_PORCH,
  ADD_PORCH_STEPS,
  REMOVE_PORCH,
  REMOVE_PORCH_STEPS,
  SET_PORCH_OUTLINE,
  SET_PORCH_PARAMETERS,
  SET_PORCH_ROOF_FORM,
  SET_PORCH_ROOF_GUTTERS,
  SET_PORCH_STEPS,
  addPorch,
  addPorchSteps,
  removePorch,
  removePorchSteps,
  setPorchOutline,
  setPorchOutlineAndSteps,
  setPorchParameters,
  setPorchRoofForm,
  setPorchRoofGutters,
  setPorchSteps,
} from './commands/handlers/porch-commands'
export { registerPorchCommands } from './commands/handlers/porch-command-handlers'
export type {
  AddBayParams,
  BayChanges,
  MoveBayParams,
  SetBayFacetWindowsParams,
  SetBayParams,
  SetBayTypeParams,
} from './commands/handlers/bay-commands'
export {
  ADD_BAY,
  MOVE_BAY,
  SET_BAY,
  SET_BAY_FACET_WINDOWS,
  SET_BAY_TYPE,
  addBay,
  moveBay,
  setBay,
  setBayFacetWindows,
  setBayType,
  setBayTypeAtFace,
} from './commands/handlers/bay-commands'
export { registerBayCommands } from './commands/handlers/bay-command-handlers'
export type {
  RemoveElementsParams,
  TranslateElementsParams,
} from './commands/handlers/element-commands'
export {
  REMOVE_ELEMENTS,
  TRANSLATE_ELEMENTS,
  registerElementCommands,
  removeElements,
  translateElements,
} from './commands/handlers/element-commands'
export type {
  AddStairParams,
  MoveStairParams,
  RemoveStairParams,
  RotateStairParams,
  SetStairRunTypeParams,
} from './commands/handlers/stair-commands'
export {
  ADD_STAIR,
  MOVE_STAIR,
  REMOVE_STAIR,
  ROTATE_STAIR,
  SET_STAIR_RUN_TYPE,
  addStair,
  moveStair,
  registerStairCommands,
  removeStair,
  rotateStair,
  setStairRunType,
} from './commands/handlers/stair-commands'
export type {
  AddWallParams,
  MoveWallEndpointParams,
  SetWallThicknessParams,
  WallEnd,
} from './commands/handlers/wall-commands'
export {
  ADD_WALL,
  MOVE_WALL_ENDPOINT,
  SET_WALL_THICKNESS,
  addWall,
  moveWallEndpoint,
  registerWallCommands,
  setWallThickness,
} from './commands/handlers/wall-commands'
export type {
  CalibrateUnderlayParams,
  MoveUnderlayParams,
  PlaceUnderlayParams,
  RemoveUnderlayParams,
  SetUnderlayOpacityParams,
  SetUnderlayVisibilityParams,
} from './commands/handlers/underlay-commands'
export {
  CALIBRATE_UNDERLAY,
  MOVE_UNDERLAY,
  PLACE_UNDERLAY,
  REMOVE_UNDERLAY,
  SET_UNDERLAY_OPACITY,
  SET_UNDERLAY_VISIBILITY,
  calibrateUnderlay,
  moveUnderlay,
  placeUnderlay,
  registerUnderlayCommands,
  removeUnderlay,
  setUnderlayOpacity,
  setUnderlayVisibility,
} from './commands/handlers/underlay-commands'
export type {
  FlipOpeningParams,
  MoveOpeningParams,
  OpeningDimensions,
  OpeningOrientationAxis,
  OpeningSillOrLintelChange,
  PlaceOpeningParams,
  RemoveOpeningParams,
  ResizeOpeningEdgeParams,
  ResizeOpeningParams,
  SetOpeningTypeParams,
} from './commands/handlers/opening-commands'
export {
  FLIP_OPENING,
  MOVE_OPENING,
  PLACE_OPENING,
  REMOVE_OPENING,
  RESIZE_OPENING,
  RESIZE_OPENING_EDGE,
  SET_OPENING_TYPE,
  flipOpening,
  moveOpening,
  placeOpening,
  registerOpeningCommands,
  removeOpening,
  resizeOpening,
  resizeOpeningEdge,
  setOpeningProjection,
  setOpeningSillOrLintel,
  setOpeningType,
} from './commands/handlers/opening-commands'
export type {
  MoveFurnitureParams,
  PlaceFurnitureParams,
  RemoveFurnitureParams,
  ResizeFurnitureParams,
  RotateFurnitureParams,
  SetFurnitureHeightParams,
  SetFurnitureNameParams,
} from './commands/handlers/furniture-commands'
export type {
  SetFurnitureElevationParams,
  SetFurnitureFitParams,
} from './commands/handlers/furniture-elevation-and-fit-commands'
export {
  SET_FURNITURE_ELEVATION,
  SET_FURNITURE_FIT,
  registerFurnitureElevationAndFitCommands,
  setFurnitureElevation,
  setFurnitureFit,
} from './commands/handlers/furniture-elevation-and-fit-commands'
export {
  MOVE_FURNITURE,
  PLACE_FURNITURE,
  REMOVE_FURNITURE,
  RESIZE_FURNITURE,
  ROTATE_FURNITURE,
  SET_FURNITURE_HEIGHT,
  SET_FURNITURE_NAME,
  moveFurniture,
  placeFurniture,
  registerFurnitureCommands,
  removeFurniture,
  resizeFurniture,
  rotateFurniture,
  setFurnitureHeight,
  setFurnitureName,
} from './commands/handlers/furniture-commands'
export type {
  AddDimensionParams,
  RemoveDimensionParams,
} from './commands/handlers/dimension-commands'
export {
  ADD_DIMENSION,
  REMOVE_DIMENSION,
  addDimension,
  registerDimensionCommands,
  removeDimension,
} from './commands/handlers/dimension-commands'
export type {
  PasteEntitiesParams,
  RotateEntitiesParams,
} from './commands/handlers/transform-commands'
export {
  PASTE_ENTITIES,
  ROTATE_ENTITIES,
  pasteEntities,
  registerTransformCommands,
  rotateEntities,
  selectionCenter,
} from './commands/handlers/transform-commands'
export type {
  RoomTarget,
  SetRoomCeilingHeightParams,
  SetRoomCustomPolygonParams,
  SetRoomNameParams,
  SetRoomPeriodParams,
  SetRoomPurposeParams,
  SetRoomStyleParams,
  SetRoomSubPurposeParams,
} from './commands/handlers/room-commands'
export {
  SET_ROOM_CEILING_HEIGHT,
  SET_ROOM_CUSTOM_POLYGON,
  SET_ROOM_NAME,
  SET_ROOM_PERIOD,
  SET_ROOM_PURPOSE,
  SET_ROOM_STYLE,
  SET_ROOM_SUB_PURPOSE,
  registerRoomCommands,
  roomTarget,
  setRoomCeilingHeight,
  setRoomCustomPolygon,
  setRoomName,
  setRoomPeriod,
  setRoomPurpose,
  setRoomStyle,
  setRoomSubPurpose,
} from './commands/handlers/room-commands'
export type {
  DimensionSceneNode,
  FurnitureSceneNode,
  OpeningSceneNode,
  RoomSceneNode,
  SceneGraph,
  SceneNode,
  StairSceneNode,
  UnderlaySceneNode,
  WallSceneNode,
} from './scene/scene-graph'
export type { RoomCut } from './scene/room-cut'
export type { OutlineWallFace } from './scene/room-outline-stretches'
export {
  DIMENSION_NODE_PREFIX,
  FLOOR_NODE_PREFIX,
  FURNITURE_NODE_PREFIX,
  OPENING_NODE_PREFIX,
  STAIR_NODE_PREFIX,
  UNDERLAY_NODE_PREFIX,
  WALL_NODE_PREFIX,
  deriveDimensionNode,
  deriveDimensionNodesForFloor,
  deriveFloorNode,
  deriveFurnitureNode,
  deriveOpeningNode,
  deriveOpeningNodesForFloor,
  deriveRoomNodesForFloor,
  deriveSceneGraph,
  deriveUnderlayNode,
  deriveUnderlayNodesForFloor,
  deriveWallNode,
  floorIdOf,
} from './scene/scene-graph'
export type { ExteriorWall } from './scene/exterior-walls'
export { exteriorWalls } from './scene/exterior-walls'
export type { OutdoorFace } from './scene/outdoor-faces'
export { outdoorFaceAt, outdoorFaces, wallFaceAt } from './scene/outdoor-faces'
export type { DrawnIndoorFace, IndoorFace } from './scene/indoor-faces'
export {
  drawnIndoorFaces,
  drawnIndoorFacesOfStory,
  indoorFaceAt,
  indoorFaces,
  indoorFacesOfStory,
} from './scene/indoor-faces'
export type {
  FaceCover,
  FacePolygon,
  FinishRegionInput,
  WallFaceCovers,
} from './scene/finish-region-covers'
export {
  crossingsAtHeight,
  faceCoverAt,
  faceExtent,
  finishRegionFaces,
  isSameFace,
  outlineProblem,
  PLAN_FINISH_HEIGHT_MM,
  wallFaceCovers,
} from './scene/finish-region-covers'
export type { CeilingCovers } from './scene/finish-region-ceiling-covers'
export {
  ceilingCovers,
  cornersOnCeiling,
  finishRegionCeiling,
  isOnCeiling,
} from './scene/finish-region-ceiling-covers'
export type { FinishRegionProblem } from './scene/finish-region-problems'
export { finishRegionProblems } from './scene/finish-region-problems'
export type { ScopeFace } from './scene/scope-faces'
export { scopeFaces } from './scene/scope-faces'
export type { OutdoorExtent } from './scene/outdoor-faces-of-story'
export {
  outdoorExtentOf,
  outdoorFacesOfStory,
  outdoorSidesOf,
} from './scene/outdoor-faces-of-story'
export type { StoryExterior } from './scene/story-exterior'
export { gableWallsOfStory, storyExteriorOf } from './scene/story-exterior'
export { openingRoomSide, withRoomSide } from './scene/opening-room-side'
export { openingProjection, openingProjectionBox } from './scene/opening-projection'
export type { OpeningStone, OpeningStoneSite } from './scene/opening-stone-boxes'
export { openingStoneBoxes, openingStoneOutline } from './scene/opening-stone-boxes'
export type { OpeningStoneChoice, StoneSize } from './scene/opening-stone-choice'
export { openingStoneChoice, openingTakesLintel } from './scene/opening-stone-choice'
export type { OpeningStoneInput, OpeningStoneState } from './scene/opening-stones'
export {
  isMasonryMaterial,
  openingStoneStates,
  openingStoneStatesOfGraph,
} from './scene/opening-stones'
export type { Entrance, FrontDirectionInput, PlanDirection } from './scene/front-direction'
export { PLAN_DOWN, entranceOf, frontDirection } from './scene/front-direction'
export type { Side } from './scene/entry-pose'
export { entryPose, shadedSide } from './scene/entry-pose'
export type { EntranceRole } from './scene/entrance-role'
export { entranceRoleOf } from './scene/entrance-role'
export type { WallPlanSegment } from './scene/wall-attached-furniture'
export {
  furnitureAttachedToWall,
  withAttachedFurniture,
  WALL_ATTACHMENT_TOLERANCE_MM,
} from './scene/wall-attached-furniture'
export { rawWallId } from './scene/wall-id'
export type { JunctionFadeGroup } from './scene/junction-fade'
export { junctionFadeGroups } from './scene/junction-fade'
export type { WallPlace, WallRoomSides, WallStretch } from './scene/wall-room-sides'
export { distanceAlongWall, roomSidesAt, wallStretches } from './scene/wall-room-sides'
export { createSceneGraphDeriver } from './scene/scene-graph-deriver'
export { roomAfterChange } from './scene/room-after-change'
export { sceneGraphForFloor } from './scene/scene-graph-for-floor'
export { roomFloor, roomInteriorPoint, roomLabelAnchor } from './scene/room-label-anchor'
export type { RoomLabelLines } from './scene/room-label-place'
export { boxOnFloor, placeRoomLabel } from './scene/room-label-place'
export type { ScopedSceneGraph } from './scene/scene-scope'
export { scopeSceneGraph } from './scene/scene-scope'
export { sceneGraphHasGeometry } from './scene/scene-graph-empty'
export type { Vector3, Bounds3 } from './scene/vector3'
export { planToWorld, worldToPlan } from './scene/plan-to-world'
export { cameraOutsideBuilding } from './scene/camera-outside-building'
export {
  distanceToRunRectangle,
  fadeAmount,
  FADE_FULL_DIAGONALS,
  FADE_START_DIAGONALS,
} from './scene/fade-by-distance'
export type { RunRectangle } from './scene/fade-by-distance'
export type { CameraPose, CameraViewport, EyeClearance } from './scene/camera-framing'
export {
  cameraDepthRange,
  cameraFitDistance,
  frameSceneCamera,
  sceneDepthRange,
  withDepthRangeOf,
  DEFAULT_CAMERA_POSE,
} from './scene/camera-framing'
export type { CameraPreset } from './scene/camera-presets'
export { cameraPresetPose, doorwayPose } from './scene/camera-presets'
export { signedArea, loopWorldNormal, canonicalOuterLoop, canonicalHoleLoop } from './scene/winding'
export { wallVerticalSpan, floorSlabVerticalSpan } from './scene/vertical-datum'
export { storyWallTopMm, wallHeight } from './scene/wall-height'
export { planeOf, wallTopOver } from './scene/wall-top'
export { raisedCover, type WallCover } from './roof/wall-cover'
export { ceilingHeight } from './scene/ceiling-height'
export { DEFAULT_FLOOR_SLAB_THICKNESS_MM, floorStructureDepth } from './model/floor-rules'
export { floorSlabThickness, roomSlabThickness } from './scene/floor-slab'
export type { Contour, ContourSegment } from './scene/contour'
export { openingVoidContour, rectangularVoidContour } from './scene/opening-void'
export type {
  HingeMotion,
  NoMotion,
  OpeningMotion,
  OpeningPartId,
  SlideAxis,
  SlideMotion,
} from './scene/opening-motion'
export { openingMotion, openingPartMotion, openingParts } from './scene/opening-motion'
export type { OpeningPose } from './scene/opening-pose'
export {
  advanceOpeningPose,
  openingPartTarget,
  openingTargetPose,
  settledPose,
} from './scene/opening-pose'
export { openingHeadArcs } from './scene/opening-head'
export type { OpeningHeadArc } from './scene/opening-head'
export { resolveTrimProfileSection, trimProfileSection } from './scene/trim-profile'
export {
  constructionTotalThickness,
  effectiveWallThickness,
  profileSetsThickness,
  resolveConstructionProfile,
} from './scene/construction-profile'
export type { ResolvedConstruction } from './scene/construction-profile'
export type { HostWallRun } from './scene/wall-cut-of-floor'
export { cutWallsOfFloor, openingSpansAlong } from './scene/wall-cut-of-floor'
export {
  openingFill,
  LEAF_REVEAL_GAP_MM,
  DOOR_LEAF_THICKNESS_MM,
  SASH_FRAME_WIDTH_MM,
  SASH_FRAME_THICKNESS_MM,
  GLASS_THICKNESS_MM,
} from './scene/opening-fill'
export type {
  OpeningFillPart,
  OpeningFillRole,
  OpeningFillExtent,
  HungSash,
} from './scene/opening-fill'
export type { OpeningFillKind } from './registries/element-types'
export type { PointerLookDelta, WalkInput, WalkState } from './scene/walk-camera'
export {
  MAX_WALK_PITCH_RAD,
  WALK_EYE_HEIGHT_MM,
  WALK_LOOK_DISTANCE_MM,
  WALK_SPEED_MM_PER_S,
  accumulatePointerLook,
  advanceWalk,
  pointerLookDelta,
  walkLookDirection,
  walkLookTarget,
} from './scene/walk-camera'
export type { PlanarPoint, WallSegment, WalkCollisionWorld } from './scene/walk-collision'
export {
  WALK_STEP_HEIGHT_MM,
  chimneySegmentsForWalk,
  furnitureSegmentsForWalk,
  passableDoorIds,
  resolveWalkCollision,
  wallSegmentsForWalk,
} from './scene/walk-collision'
export { wallCornerSegmentsForWalk } from './scene/walk-wall-corners'
export type { OpenParts, OpeningPartRef } from './scene/open-parts'
export {
  keepOpenPartsOfTypes,
  openOpeningIds,
  sameOpenParts,
  toggleOpenPart,
} from './scene/open-parts'
export type { OpeningInteractionState } from './scene/opening-interaction'
export { emptyOpeningInteraction, isOpeningOpen, toggleOpening } from './scene/opening-interaction'
export type { OpeningAimOutline } from './scene/opening-aim-outline'
export { openingAimOutline } from './scene/opening-aim-outline'
export type { OpeningBand, OpeningReachHit } from './scene/opening-reach'
export { DEFAULT_INTERACT_REACH_MM, openingUnderReach } from './scene/opening-reach'
export { OPENNESS_RATE_PER_S, advanceOpenness } from './scene/opening-openness'
export type {
  AssumedUnit,
  DecimalPrecision,
  DisplayPrecision,
  FormatLengthOptions,
  ImperialForm,
  MetricForm,
  Millimeters,
  ParseLengthOptions,
  UnitPreferences,
} from './units'
export {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  INCHES_PER_FOOT,
  MM_PER_CENTIMETER,
  MM_PER_FOOT,
  MM_PER_INCH,
  MM_PER_METER,
  centimetersToMillimeters,
  entryRoundingMm,
  feetToMillimeters,
  formatAdaptiveLength,
  formatLengthLimit,
  formatArea,
  formatEntryMagnitude,
  formatLength,
  inchesToMillimeters,
  lengthFormatOptions,
  metersToMillimeters,
  millimetersToCentimeters,
  millimetersToFeet,
  millimetersToInches,
  millimetersToMeters,
  parseLength,
  preferencesForUnits,
  roundToDecimalPlaces,
  roundToNearestFraction,
} from './units'
export { MAX_LENGTH_MM, MIN_POSITIVE_LENGTH_MM, assertPositiveLength } from './units/length-bounds'
export type { MigrateOptions, ProjectShape, RegistryMigration, SchemaMigration } from './migrations'
export {
  MalformedProjectError,
  MigrationFailedError,
  UnsupportedSchemaVersionError,
  isMigrationPending,
  migrateProject,
} from './migrations'
export { distance, midpoint, rotatePoint, translatePoint } from './geometry/point'
export type { PixelSegment } from './geometry/calibration'
export { applyCalibration, calibrationScale, isUnderlayScale } from './geometry/calibration'
export type { DimensionGeometry } from './geometry/dimension'
export { dimensionGeometry, dimensionLength } from './geometry/dimension'
export type { HalfPlane } from './geometry/convex-clip'
export {
  clipConvexPolygon,
  clipToHalfPlanes,
  halfPlaneLeftOf,
  insideHalfPlanes,
  reversed,
} from './geometry/convex-clip'
export type { CoverCells, Triangle } from './geometry/cut-by-covers'
export { cutTrianglesByCovers } from './geometry/cut-by-covers'
export { convexHull } from './geometry/convex-hull'
export { maximalRectangles } from './geometry/maximal-rectangles'
export type { RightAngleLoopFault } from './geometry/right-angle-loop'
export { hasInsideCorner, insideCornersOf, rightAngleLoopFault } from './geometry/right-angle-loop'
export type { RightAngleRegion } from './geometry/right-angle-region'
export { rightAngleRegionOutline } from './geometry/right-angle-region'
export { boundarySideLengths, isOneOverlappingGroup } from './geometry/rectangle-union'
export type { LoopEdge, WoundLoop } from './geometry/convex-loop-rules'
export { woundConvexLoop } from './geometry/convex-loop-rules'
export { interiorRowPoints } from './geometry/interior-point'
export { insetPolygon, pointInPolygon, polygonArea, polygonCentroid } from './geometry/polygon'
export {
  distanceToSegment,
  lineIntersection,
  nearestPointOnSegment,
  pointOnSegment,
  segmentIntersection,
} from './geometry/segment'
export {
  boundsInsidePolygon,
  hitInsidePolygon,
  hitNearPolygon,
  hitNearSegments,
  polygonCrossesBounds,
  segmentCrossesBounds,
} from './geometry/plan-hit'
export type { PlanBounds } from './geometry/plan-bounds'
export {
  expandBounds,
  planBoundsContain,
  planBoundsOf,
  requiredPlanBounds,
  unionOfPlanBounds,
} from './geometry/plan-bounds'
export { dot, leftNormal, leftPerp, shift, subtract, unit } from './geometry/vector'
export { rectangleOutline, regularPolygonOutline, squareOutline } from './geometry/turned-outlines'
export type { OutlineSnap } from './geometry/outline-snap'
export { snapToOutlines } from './geometry/outline-snap'
export {
  ANGLE_TOLERANCE_RAD,
  CAMERA_DISTANCE_ROUNDING_SHARE,
  CAP_AREA_LIMIT_MM2,
  DEFAULT_JUNCTION_TOLERANCE_MM,
  DEGENERATE_SQUARED_LENGTH_MM2,
  DERIVATION_LENGTH_TOLERANCE_MM,
  DERIVED_COORDINATE_GRID_MM,
  FADE_RUN_REACH_MM,
  FILL_CORNER_MATCH_MM,
  FRONT_DIRECTION_TIE,
  GROUND_PICK_TIE_MM,
  JOIN_DISTANCE_MM,
  LENGTH_TOLERANCE_MM,
  OUTLINE_TOLERANCE_MM,
  REACH_RAY_PARALLEL_LIMIT,
  ROOM_RING_TOLERANCE_MM,
  SMALLEST_IMPERIAL_DISPLAY_STEP_MM,
  SMALLEST_METRIC_DISPLAY_STEP_MM,
  SNAP_UNITS_PER_MM,
  SUPPORTED_EXTENT_MM,
  UNIT_NORMAL_DOT_LIMIT,
  VOID_SAME_POINT_MM,
  WALK_CONTACT_MM,
  WALL_BOUNDARY_MATCH_MM,
  WALL_FACE_DEGENERATE_LENGTH_MM,
  pointsCoincide,
  snapPointToDerivedGrid,
  snappedPointBetween,
} from './geometry/tolerance'
export type { LinePath, WallPath } from './geometry/wall-path'
export {
  linePath,
  pathEnd,
  pathLength,
  pathStart,
  pointAlong,
  wallPath,
} from './geometry/wall-path'
export type {
  WallFaceCorners,
  WallFaceGap,
  WallFaceRun,
  WallFaceStretch,
} from './geometry/wall-face'
export { solidSpans, standingFaces, wallFaceGeometry } from './geometry/wall-face'
export type { OpeningGeometry } from './topology/openings'
export {
  deriveOpeningGeometry,
  keptOnHostWall,
  openingFootprint,
  openingsAsDrawn,
  MIN_OPENING_WIDTH_MM,
} from './topology/openings'
export type { OpeningSurroundings } from './topology/opening-room'
export { positionForWidth, roomOfOpening } from './topology/opening-room'
export type { GraphEdge, PlanarGraph } from './topology/wall-graph'
export { buildWallGraph, buildWallGraphWithCoverage } from './topology/wall-graph'
export type { WallCoverage } from './topology/register-wall-stretches'
export type { WallPart } from './topology/uncovered-parts'
export { drawnWallNote, uncoveredParts, uncoveredPartsOf } from './topology/uncovered-parts'
export type { WallFootprint } from './topology/wall-footprint'
export { isPointFootprint, MITER_LIMIT, wallFootprints } from './topology/wall-footprint'
export { wallFaceOffsets } from './topology/wall-face-offsets'
export type { JunctionFill } from './topology/junction-fill'
export { junctionFills } from './topology/junction-fill'
export { wallJunctions } from './topology/wall-junctions'
export type { JunctionOpeningInput, OpeningGround } from './topology/junction-openings'
export { openingGroundAt } from './topology/junction-openings'
export { cutWalls } from './topology/wall-cut'
export type { OpeningPlacement, ResolvedOpeningEdge } from './topology/opening-edge'
export { edgeCarriesWall, resolveOpeningEdge } from './topology/opening-edge'
export type { Room } from './topology/rooms'
export { clearHolesOf } from './topology/room-holes'
export {
  ROOM_ID_PREFIX,
  deriveRooms,
  roomElementOf,
  roomIdOfElement,
  roomKey,
} from './topology/rooms'
export { ROOM_RECORD_ID_PREFIX } from './topology/room-ids'
export type {
  FloorPlanGeometry,
  NetworkEdge,
  NetworkWall,
  OpeningSpan,
  PlanGeometryRegistries,
  PlanRoom,
  SetAside,
  WallFaceRecord,
  WallNetwork,
  WallSide,
} from './topology/floor-plan-geometry'
export {
  createPlanGeometryDeriver,
  deriveFloorPlanGeometry,
  deriveOpeningSpans,
  derivePlanRooms,
  deriveWallNetwork,
} from './topology/floor-plan-geometry'
export { wallNetworkBuildCount, wallNetworkFor } from './topology/wall-network-memo'
export { joinPointerPoint } from './topology/join'
export { junctionFanBuildCount } from './topology/junction-fans'
export { stairWellPolygon } from './topology/stair-well'
export type {
  ClipboardSnapshot,
  ClipboardSource,
  InstantiatedEntities,
} from './clipboard/clipboard'
export {
  buildClipboardSnapshot,
  deserializeClipboard,
  instantiateClipboard,
  serializeClipboard,
} from './clipboard/clipboard'
export { freePasteOffset } from './clipboard/paste-offset'
export type { PreparedPaste } from './clipboard/prepare-paste'
export { clipboardSourceOf, preparePaste } from './clipboard/prepare-paste'
export type { ClipboardTake } from './clipboard/take-for-clipboard'
export { clipboardElements, takeForClipboard } from './clipboard/take-for-clipboard'
export type { ExportMediaType, ExportResult, Exporter } from './export/exporter'
export type { SvgView, SvgViewOptions } from './export/svg/svg-view'
export { createSvgView, planContentBounds } from './export/svg/svg-view'
export type { SvgPlanLabel } from './export/svg/svg-plan-labels'
export { svgPlanLabels } from './export/svg/svg-plan-labels'
export type { SvgPlanExportOptions } from './export/svg/svg-plan-exporter'
export { SvgPlanExporter } from './export/svg/svg-plan-exporter'
export { createPlanPreview } from './export/svg/plan-preview'
export type { LinearRgb, OkLab, Srgb } from './color/oklab'
export { linearToSrgb, okLabToSrgb, srgbToLinear, srgbToOkLab } from './color/oklab'
export type { ObservationInstant } from './environment/observation-time'
export {
  MINUTES_PER_DAY,
  formatObservationDateTime,
  formatObservationTime,
  isObservationInstantIso,
  observationInstantToIso,
  parseObservationInstant,
} from './environment/observation-time'
export type {
  OpeningConditions,
  OpeningConditionsInput,
  OpeningInstantInput,
} from './environment/opening-instant'
export {
  openingConditions,
  openingInstant,
  storedOpeningConditions,
} from './environment/opening-instant'
export type { SolarAngles, SolarPositionInput } from './environment/solar-position'
export { solarPosition } from './environment/solar-position'
export { utcOffsetMinutesFor } from './environment/timezone-offset'
export { sunWorldDirection } from './environment/sun-world-direction'
export type { ShadowFitInput } from './environment/shadow-fit'
export { MAX_SHADOW_TEXEL_MM, boundsRadius, shadowFitBounds } from './environment/shadow-fit'
export type { SkyLighting } from './environment/sky-model'
export { DEFAULT_CLOUD_COVER, skyLighting } from './environment/sky-model'
export type { SkyDomeInput } from './environment/sky-dome'
export { skyDomeRadiance, sunAltitudeOf } from './environment/sky-dome'
export {
  GROUND_BOUNCE_COLOR,
  GROUND_GRASS_REFERENCE,
  GROUND_SURFACE_COLOR,
  GROUND_SURFACE_HEX,
} from './environment/ground-surface'
export {
  NEUTRAL_DOME_SPHERICAL_HARMONICS,
  SH_COEFFICIENT_COUNT,
  evaluateSphericalHarmonics,
  projectDomeToSphericalHarmonics,
} from './environment/spherical-harmonics'
export type {
  EnvironmentLighting,
  EnvironmentLightingInput,
} from './environment/environment-lighting'
export { computeEnvironmentLighting } from './environment/environment-lighting'
export { agxNeutralInverse, agxNeutralResponse } from './environment/tone-response'
export {
  DAYLIGHT_REFERENCE_INSTANT,
  DAYLIGHT_REFERENCE_PLACE,
  referenceLightingInput,
} from './environment/daylight-reference'
export type { MatteSurface } from './environment/light-model'
export { predictedMatteRadiance, skyAmbientLevel } from './environment/light-model'
export type { DaylightSample, DaylightSite } from './environment/daylight-site'
export { daylightSampleOf, daylightSiteFor } from './environment/daylight-site'
export type { DaylightCalibration, LevelCardLight } from './environment/daylight-calibration'
export {
  DAYLIGHT_CALIBRATION,
  LUX_PER_UNIT_IRRADIANCE,
  NIGHT_DIFFUSE_LEVEL,
  REFERENCE_HORIZONTAL_ILLUMINANCE_LUX,
  SUN_OPTICAL_DEPTH,
  WHITE_CODE_FLOOR,
  diffuseLevelAt,
  directToDiffuseRatio,
  levelCardLight,
  relativeAirMass,
  sunLevelAt,
} from './environment/daylight-calibration'
export type {
  ViewStyle,
  EnvironmentState,
  EnvironmentSceneIdentity,
} from './environment/environment-state'
export {
  DEFAULT_ENVIRONMENT_STATE,
  openingEnvironmentFor,
  openingStyleFor,
  captureEnvironmentScene,
  applyEnvironmentScene,
  viewingConditionsOf,
} from './environment/environment-state'
export { NEUTRAL_REFERENCE_WHITE, colorCheckLighting } from './environment/color-check'
export {
  DRAFTING_KEY_LIGHT_ELEVATION_RADIANS,
  DRAFTING_KEY_LIGHT_LEVEL,
  draftingLighting,
} from './environment/drafting-lighting'
export type { SceneLinearRgb, ToneMappingOperator } from './environment/tone-mapping'
export {
  DEFAULT_DRAFTING_BACKDROP,
  preToneMapBackdropFor,
  toneMappingOperatorFor,
} from './environment/tone-mapping'
export type {
  QualityLevel,
  QualityLevelInput,
  QualitySettings,
  WorkingRenderBackend,
} from './environment/quality-level'
export { qualityLevelFor, qualitySettingsFor } from './environment/quality-level'
export { formatHex, parseHex } from './color/hex'
export { contrastRatio, linearLuminance, relativeLuminance } from './color/contrast'
export { readableTextColor } from './color/readable-text-color'
export type { Color, NamedColor } from './color/color'
export { colorFromHex, colorFromOkLab } from './color/color'
export { NEUTRAL_COLOR, shownColor } from './color/shown-color'
export {
  mixColors,
  nearestColor,
  oklabChroma,
  perceptualDistance,
  shadowColor,
} from './color/operations'
export type { ToneMapExtremeSwatch } from './color/color-accuracy'
export {
  COLOR_ACCURACY_SWATCHES,
  COLOR_ACCURACY_TOLERANCE,
  TONE_MAP_EXTREME_NEUTRAL_CHROMA_BOUND,
  TONE_MAP_EXTREME_SWATCHES,
  TONE_MAP_EXTREME_TOLERANCE,
  withinColorTolerance,
  withinNeutralChroma,
} from './color/color-accuracy'
export type { PerceivedShift } from './color/perceived-shift'
export {
  PERCEIVED_AXIS_THRESHOLD,
  describePerceivedShift,
  perceivedShiftLabel,
} from './color/perceived-shift'
export type { Palette } from './registries/palettes'
export { PALETTE_REGISTRY_VERSION, builtinPalettes } from './registries/palettes'
export type { ProjectPalette } from './model/types'
export type {
  BrickSize,
  PorchPart,
  PorchSurfaceRef,
  RoomSurfaceKind,
  RoomSurfaceRef,
  SurfaceRef,
  SurfaceTreatment,
} from './model/paint'
export {
  isRoomSurface,
  patternTreatment,
  roomSurfaceKey,
  roomSurfaceRef,
  solidTreatment,
  storySurfaceOf,
  surfaceKey,
  surfaceKeyOwnerId,
  storedTint,
  surfaceTint,
  surfaceTintHex,
  tiledImageTreatment,
} from './model/paint'
export { ownSurfacePaint, resolveSurfacePaint } from './paint/resolve-surface-paint'
export type { PaintMap } from './paint/room-finish'
export { roomRecordHasFinish, shownSurfaceKey } from './paint/room-finish'
export type { PaintableSurface } from './paint/paintable-surfaces'
export { paintableSurfaces } from './paint/paintable-surfaces'
export { isRoofPaintKey } from './paint/roof-paint-keys'
export { isPorchPaintKey } from './paint/porch-paint-keys'
export type { SurfaceDrawList } from './paint/surface-drawn-as'
export { surfaceDrawnAs } from './paint/surface-drawn-as'
export {
  exteriorRegionRef,
  outdoorFaceDrawList,
  storyExteriorRef,
} from './paint/outdoor-face-surfaces'
export { indoorFaceStartSurface } from './paint/indoor-face-surfaces'
export { ownCladdingCount, ownCladdingsOnStory, storyHasCladding } from './paint/story-cladding'
export { wholeSurfaceOf } from './paint/whole-surface'
export type { PatternFinish } from './paint/pattern-colors'
export { patternInColor } from './paint/pattern-colors'
export {
  drawnMotif,
  inBrickSize,
  laidBrickOf,
  namedBrickSizeOf,
  treatmentInPattern,
} from './paint/brick-size'
export type { LatLong, Obstruction, Site } from './model/site'
export { DEFAULT_GRADE_ELEVATION_MM, resolveGradeElevation } from './model/site'
export { isSiteLocation, SITE_LOCATION_MESSAGE } from './model/site-rules'
export type { SiteTimezone } from './model/site-timezone'
export { timezoneOf } from './model/site-timezone'
export type {
  AddPaletteColorParams,
  CreateProjectPaletteParams,
  RemovePaletteColorParams,
  RemoveProjectPaletteParams,
  RenameProjectPaletteParams,
} from './commands/handlers/palette-commands'
export {
  ADD_PALETTE_COLOR,
  CREATE_PROJECT_PALETTE,
  REMOVE_PALETTE_COLOR,
  REMOVE_PROJECT_PALETTE,
  RENAME_PROJECT_PALETTE,
  addPaletteColor,
  createProjectPalette,
  registerPaletteCommands,
  removePaletteColor,
  removeProjectPalette,
  renameProjectPalette,
} from './commands/handlers/palette-commands'
export type {
  AssignSurfaceTreatmentParams,
  ClearSurfacePaintParams,
  SetSurfaceEntriesParams,
  SurfaceEntryChange,
} from './commands/handlers/paint-commands'
export {
  ASSIGN_SURFACE_TREATMENT,
  CLEAR_SURFACE_PAINT,
  SET_SURFACE_ENTRIES,
  assignSurfacePaint,
  assignSurfaceTreatment,
  clearSurfacePaint,
  registerPaintCommands,
  setSurfaceEntries,
} from './commands/handlers/paint-commands'
export type {
  AddObstructionParams,
  RemoveObstructionParams,
  SetSiteLocationParams,
  SetSiteNorthBearingParams,
  SetSiteTimezoneParams,
} from './commands/handlers/site-commands'
export {
  ADD_OBSTRUCTION,
  CLEAR_SITE_GRADE_ELEVATION,
  REMOVE_OBSTRUCTION,
  SET_SITE_GRADE_ELEVATION,
  SET_SITE_LOCATION,
  SET_SITE_NORTH_BEARING,
  SET_SITE_TIMEZONE,
  addObstruction,
  clearSiteGradeElevation,
  registerSiteCommands,
  removeObstruction,
  setSiteGradeElevation,
  setSiteLocation,
  setSiteNorthBearing,
  setSiteTimezone,
} from './commands/handlers/site-commands'
export type { MarkMainEntranceParams } from './commands/handlers/entrance-commands'
export {
  CLEAR_MAIN_ENTRANCE,
  MARK_MAIN_ENTRANCE,
  clearMainEntrance,
  markMainEntrance,
  registerEntranceCommands,
} from './commands/handlers/entrance-commands'
export { countMarkedDoors, withoutEntranceMark } from './commands/entrance-rule'
export type {
  EnvironmentScene,
  OpeningLight,
  ViewingConditions,
  WeatherConditions,
} from './model/environment-scene'
export type {
  AddEnvironmentSceneParams,
  RemoveEnvironmentSceneParams,
  RenameEnvironmentSceneParams,
} from './commands/handlers/environment-scene-commands'
export {
  ADD_ENVIRONMENT_SCENE,
  REMOVE_ENVIRONMENT_SCENE,
  RENAME_ENVIRONMENT_SCENE,
  addEnvironmentScene,
  registerEnvironmentSceneCommands,
  removeEnvironmentScene,
  renameEnvironmentScene,
} from './commands/handlers/environment-scene-commands'
export type { SetOpeningLightParams } from './commands/handlers/opening-light-commands'
export {
  CLEAR_OPENING_LIGHT,
  SET_OPENING_LIGHT,
  clearOpeningLight,
  registerOpeningLightCommands,
  setOpeningLight,
} from './commands/handlers/opening-light-commands'
export {
  createDocumentValidator,
  createLoadValidationGate,
  createStrictValidator,
  createTolerantValidator,
  isReverseDnsNamespace,
} from './format'
export type {
  DocumentIssueReporter,
  DocumentValidationResult,
  DocumentValidator,
  ExtensionSchemaRegistry,
  LoadValidationGateOptions,
} from './format'
export { KNOWN_KEYS, KNOWN_ROOT_TYPE, typesWithExtensions, variantTypeOf } from './model/known-keys'
export type { KnownKeyTable, KnownType, KnownUnion, KnownValue } from './model/known-keys'
export { registerAllProjectCommands } from './commands/handlers/register-all-project-commands'
export type { DaylightAperture, DaylightField, DaylightRoom } from './daylight/daylight-field'
export {
  createDaylightField,
  DAYLIGHT_FIELD_CELL_SIZE_MM,
  daylightFieldCellIndex,
  DEFAULT_WINDOW_NET_TRANSMITTANCE,
  OPEN_DOORWAY_NET_TRANSMITTANCE,
  sampleSkyVisibility,
  SKY_VISIBILITY_CHANNEL,
} from './daylight/daylight-field'
export type { DaylightFieldSolver, SkyLuminance } from './daylight/sky-visibility'
export {
  createDaylightFieldSolver,
  DAYLIGHT_WORK_PLANE_HEIGHT_MM,
  UNIFORM_SKY,
  UNPAINTED_SURFACE_REFLECTANCE,
} from './daylight/sky-visibility'
export type { Reveal, WallRectangle } from './daylight/form-factor'
export { horizontalPointToWallRectangle, visibleThroughReveal } from './daylight/form-factor'
export type { FormatFault } from './format/codec/codec-types'
export type {
  CodecOptions,
  DecodedDocument,
  DecodeFailure,
  DecodeResult,
  EncodedDocument,
  GraftDropped,
  ReadFailure,
} from './format/codec/codec-types'
export { decodeDocument } from './format/codec/decode-document'
export { encodeDocument } from './format/codec/encode-document'
export type { OwnFloorIds } from './format/codec/own-floor-ids'
export { withOwnIds } from './format/codec/own-ids'
export { isSavedByNewerBuild } from './format/codec/revision'
export {
  bestEffortProjectName,
  readStoredFacts,
  storedContentHashes,
} from './format/best-effort-read'
export { contentHashesIn } from './assets/content-hashes-in'
export type { CatalogId, CatalogIdParse } from './assets/catalog-id'
export {
  parseCatalogId,
  formatCatalogId,
  categoryOf,
  RESERVED_NAMESPACE_PREFIXES,
} from './assets/catalog-id'
export type { SocketPredicate, SocketPredicateParse } from './assets/socket-predicate'
export { parseSocketPredicate, matchesPredicate } from './assets/socket-predicate'
export type { SubResource, SubResourceKind, SubResourceParse } from './assets/sub-resource'
export {
  SUB_RESOURCE_KINDS,
  SUB_RESOURCE_SEPARATOR,
  isSubResourceName,
  formatSubResource,
  parseSubResourceText,
} from './assets/sub-resource'
export type { DataRemovingRepair, RepairOffer } from './repairs/repair-list'
export { DATA_REMOVING_REPAIRS, findRepairOffer } from './repairs/repair-list'
export { repairOfferFor } from './repairs/find-repair-offer'
export type { Catalog, CatalogPackEntry, CatalogValidation } from './assets/catalog'
export { CATALOG_VERSION, validateCatalog } from './assets/catalog'
export { comparePackVersions } from './assets/pack-version'
export type { ReadablePackSelection } from './assets/catalog-selection'
export { selectReadablePacks } from './assets/catalog-selection'
export { isAllowedLicenseMove, mostPermissiveLicense } from './assets/license-moves'
export type { SurfaceTiling, Uv, WallFacePoint } from './scene/surface-uv'
export { planSurfaceUv, wallFaceUv } from './scene/surface-uv'
export type { SurfaceFrame, SurfacePoint } from './scene/surface-frame'
export { frameSurfaceUv } from './scene/surface-frame'
export type { RoofPlaneNode, RoofSceneNode } from './scene/roof-scene-node'
export { ROOF_NODE_PREFIX, isRoofSceneNode, roofSceneNode } from './scene/roof-scene-node'
export { roofPlanesOf } from './scene/roof-planes'
export type {
  GableWallCorner,
  GableWallNode,
  GableWallPart,
  GableWallSide,
} from './scene/roof-gable-walls'
export type { WallUnderEdge } from './scene/wall-under-edge'
export { wallUnderEdge } from './scene/wall-under-edge'
export type { SurfaceTextureRole, SurfaceTextureRoleMap } from './scene/surface-roles'
export { exteriorFaceSide, SURFACE_TEXTURE_ROLES, surfaceRefsByRole } from './scene/surface-roles'
export type {
  BoxGutter,
  GutterLiner,
  Roof,
  RoofBreak,
  RoofEdge,
  RoofEdgeKind,
  RoofGutter,
  RoofProfile,
} from './model/roof'
export type {
  OpeningLintel,
  OpeningSill,
  SillOrLintelSetting,
  StoneSetting,
} from './model/opening-sill-and-lintel'
export type { NewRoofEdge, NewRoofOptions } from './roof/create-roof'
export { createRoof } from './roof/create-roof'
export type {
  OpenRoomArea,
  RoofStartingValues,
  StoryCover,
  StoryCoverRefusal,
} from './roof/cover-story'
export { coverStoryRoofs, storyCover } from './roof/cover-story'
export type { FloorStoryCoverRefusal } from './roof/floor-story-cover'
export { floorStoryCover } from './roof/floor-story-cover'
export { repeatsRoofFootprint } from './roof/roof-footprint'
export type { RoofRectangle } from './roof/rectangle-roof'
export { rectangleRoof, roofRectangleCorners } from './roof/rectangle-roof'
export type { OutlineRoof, OutlineRoofRefusal } from './roof/outline-roof'
export { outlineRoof } from './roof/outline-roof'
export {
  MAXIMUM_GUTTER_WIDTH_MM,
  MAXIMUM_ROOF_OVERHANG_MM,
  MAXIMUM_ROOF_PITCH,
  MINIMUM_ROOF_EDGES,
  MINIMUM_ROOF_EDGE_LENGTH_MM,
  allowedRoofPitch,
  checkedRoof,
} from './roof/roof-rules'
export type { RoofBodyPlane, RoofBody, RoofPoint } from './roof/roof-body'
export {
  eavePlaneHeightAt,
  eavePlanes,
  roofBody,
  roofBodyHeightAt,
  roofBodyPlanes,
  roofFootprint,
  roofPlateBelowWalls,
  roofPlateHeight,
} from './roof/roof-body'
export type { RoofFace } from './roof/roof-faces'
export { onSamePlane, roofFaces } from './roof/roof-faces'
export type { RoofLine, RoofLineKind } from './roof/roof-lines'
export { roofLines } from './roof/roof-lines'
export type { CompassPoint } from './geometry/outline-edge-facing'
export { outlineCornerFacing, outlineEdgeFacing } from './geometry/outline-edge-facing'
export { roofEdgeFacing } from './roof/roof-edge-facing'
export { sidesAgainstWalls, withSidesAgainstWalls } from './roof/sides-against-walls'
export type { GableEndWall } from './roof/gable-end-walls'
export { gableEndWalls } from './roof/gable-end-walls'
export { DEFAULT_ROOF_THICKNESS_MM, roofThickness } from './roof/roof-thickness'
export type {
  RoofEaveEnd,
  RoofEaveEndCorners,
  RoofEaves,
  RoofFascia,
  RoofSoffit,
} from './roof/roof-eaves'
export { roofEaves } from './roof/roof-eaves'
export type {
  RoofGutterEnd,
  RoofGutterFloor,
  RoofGutterParts,
  RoofGutterSide,
} from './roof/roof-gutters'
export { NO_GUTTER_PARTS } from './roof/roof-gutters'
export type { RoofGutterFit } from './roof/roof-gutter-fit'
export { roofGutterFit } from './roof/roof-gutter-fit'
export { sameRoofGutter } from './scene/overlapping-roof-bodies'
export type { RoofGeometry } from './roof/roof-geometry'
export { deriveRoofGeometry } from './roof/roof-geometry'
export { roofSurfaceHeightAt } from './roof/roof-surface-height'
export type { RoofForm } from './roof/roof-form'
export type {
  Porch,
  PorchCheekWallTop,
  PorchCheekWalls,
  PorchEdge,
  PorchEdgeKind,
  PorchRailing,
  PorchRoof,
  PorchSteps,
  PorchSupports,
  PorchWallTie,
} from './model/porch'
export type { Bay, BayFacet, BayFacetWindow, BayGlazing } from './model/bay'
export type {
  AlongRef,
  CeilingLine,
  CeilingPoint,
  FaceRun,
  FaceSpan,
  FinishRegion,
  FinishRegionPart,
  FinishRegionScope,
  HeightRef,
  OutlineCorner,
  WallFaceId,
} from './model/finish-regions'
export {
  finishRegionRef,
  finishRegionsOfRoom,
  finishRegionsOfStoryExterior,
} from './model/finish-regions'
export { defaultFacetWindow, defaultGlazing } from './bay/bay-default-glazing'
export { areasNoLongerDrawn } from './bay/bay-facet-areas'
export { facetsLosingPaint } from './bay/bay-facet-paint'
export type { FacetWindowChange } from './bay/bay-facet-windows'
export { withFacetWindows } from './bay/bay-facet-windows'
export type { BayFace, BayFaceMeasures, FacetFaceSpan } from './bay/bay-face-measures'
export { bayFaceMeasures, facetFaceSpans } from './bay/bay-face-measures'
export type { BayFacetLine } from './bay/bay-facets'
export { bayFacets, bayForm, facetLengths, frontSkew, sideAngles } from './bay/bay-facets'
export type { TypedBayMeasure } from './bay/bay-from-face-measure'
export { bayFromTypedMeasure } from './bay/bay-from-typed-measure'
export type { BayFloor } from './bay/bay-placement'
export { drawnBays } from './bay/bay-placement'
export { BAY_MESSAGES } from './bay/bay-messages'
export { bayRejection } from './bay/bay-rejection'
export { checkBayPlace, checkBaySize, MAX_BOW_SEGMENTS, MIN_BOW_SEGMENTS } from './bay/bay-rules'
export type { BaySideEnd } from './bay/bay-side-ends'
export { leftSideEnd, rightSideEnd } from './bay/bay-side-ends'
export type { BayStretch } from './bay/bay-span'
export { bayStretch, checkBaySpan } from './bay/bay-span'
export type { FacetClearSpan } from './bay/bay-window-rules'
export {
  checkBayWindows,
  checkFacetWindow,
  facetClearSpan,
  fittedWindow,
} from './bay/bay-window-rules'
export { bayTypeNamed } from './bay/bay-type-named'
export type { EqualSidesFrom } from './bay/bay-with-equal-sides'
export { bayWithEqualSides } from './bay/bay-with-equal-sides'
export { bowSegmentCount } from './bay/bow-arc'
export { startingBayPreset } from './bay/bay-starting-preset'
export type { NewBayOptions } from './bay/create-bay'
export { createBay } from './bay/create-bay'
export type { BayPlacement, PlaceBayOptions } from './bay/place-bay'
export { placeBay } from './bay/place-bay'
export type { NewPorchEdge, NewPorchOptions, NewPorchSteps } from './porch/create-porch'
export { createPorch } from './porch/create-porch'
export type { NewFlightPlace } from './porch/new-porch-steps'
export {
  NEW_PORCH_STEPS_TREAD_DEPTH_MM,
  NEW_PORCH_STEPS_WIDTH_MM,
  solidInTheWayOfNewSteps,
  startingFlightPlace,
  startingFlightPoint,
  withNewPorchSteps,
} from './porch/new-porch-steps'
export { freeOpenEdgeSegments, openEdgeAt } from './porch/open-edge-at'
export type { NewFlightPreview } from './porch/new-flight-preview'
export { newFlightPreview, newFlightRun } from './porch/new-flight-preview'
export type { DrawnFlight, FlightAim, FlightCandidate } from './porch/flight-candidate'
export { candidateFlight, flightCandidate } from './porch/flight-candidate'
export type { SceneAimSetting } from './porch/flight-aim-from-scene'
export { FLOAT_MIN_DISTANCE_MM, flightAimFromScene } from './porch/flight-aim-from-scene'
export { flightGhostPrisms } from './porch/flight-ghost-prisms'
export { withAttachedEdges } from './porch/porch-attachment'
export { withResizedEdgesMarked } from './scene/porch-edit'
export { porchHandles, porchResized, porchResizeRefusal } from './porch/porch-handles'
export type { PorchHandle } from './porch/porch-handles'
export type { RemovablePorchParameter } from './porch/porch-parameters'
export {
  DEFAULT_PORCH_RAILING,
  DEFAULT_PORCH_ROOF,
  DEFAULT_PORCH_SUPPORTS,
  porchParametersOf,
  porchParametersWithout,
} from './porch/porch-parameters'
export type { PorchBeam, PorchCeiling } from './porch/porch-beam-ceiling'
export { porchBeams, porchCeiling } from './porch/porch-beam-ceiling'
export type { PorchApron, PorchDeck } from './porch/porch-deck'
export { porchAprons, porchArea, porchDeck } from './porch/porch-deck'
export type { PorchContext, PorchLevels } from './porch/porch-levels'
export { porchLevels } from './porch/porch-levels'
export { porchContextOf } from './porch/porch-context-of'
export type { HouseSolid, HouseSolidKind } from './porch/house-solids'
export { houseSolids } from './porch/house-solids'
export type { SettledFlight } from './porch/flight-beside-house'
export { settledFlight, solidMetByFlight } from './porch/flight-beside-house'
export { houseSolidNewlyMetBySteps } from './porch/house-newly-met-by-steps'
export { HOUSE_SOLID_NAMES, stepsInTheWaySentence } from './porch/steps-in-the-way-sentences'
export type { PorchGeometry } from './porch/porch-geometry'
export { derivePorchGeometry } from './porch/porch-geometry'
export type { PorchRailingRun } from './porch/porch-railing'
export { porchRailing } from './porch/porch-railing'
export {
  porchGutterFit,
  porchGutterSides,
  porchWithGutters,
  withoutStrayPorchGutters,
} from './porch/porch-gutters'
export { porchRoof, porchRoofEdge } from './porch/porch-roof'
export type { PorchRoofSide } from './porch/porch-roof-bodies'
export { porchRoofBodies, porchRoofSides } from './porch/porch-roof-bodies'
export type { PorchRoofFormChange, PorchRoofShape } from './porch/porch-roof-form'
export {
  porchOutlineWithSideKind,
  porchRoofFormChange,
  porchRoofShapeOf,
  porchRoofShapes,
} from './porch/porch-roof-form'
export { PORCH_MANSARD_BREAK_HEIGHT_MM } from './porch/porch-mansard-roof'
export { porchOutlineCarriedOver } from './porch/porch-outline-carried-over'
export { porchHandleChangeRefusal } from './porch/porch-house-overlap'
export type { PorchArmPlacement, PorchArmRefusal } from './porch/porch-arm'
export { middleOfLongestOpenEdge, porchArmDirection, porchArmPlacement } from './porch/porch-arm'
export type { PorchPlacement, PorchPlacementRefusal } from './porch/porch-placement'
export { porchPlacement } from './porch/porch-placement'
export { edgeEnd } from './porch/porch-flight-span'
export { acceptedPorch, checkedPorch, porchRuleRefusal } from './porch/porch-rules'
export { woundStoredPorch } from './porch/porch-winding'
export type { PorchResize } from './porch/porch-resized-steps'
export { stepsAfterResize } from './porch/porch-resized-steps'
export type { PorchFlightBlock } from './porch/porch-flight-blocks'
export { flightBlocks } from './porch/porch-flight-blocks'
export type { PorchCheekWall } from './porch/porch-cheek-walls'
export { cheekWallThickness, DEFAULT_PORCH_CHEEK_WALLS } from './porch/porch-cheek-walls'
export type { PorchFlight, PorchTread, PorchTreadSlab } from './porch/porch-steps'
export { porchFlights } from './porch/porch-steps'
export { stepsFittedTo } from './porch/porch-steps-fit'
export type { PorchEdgeStations } from './porch/porch-stations'
export { porchColumnPositions, porchEdgeStations } from './porch/porch-stations'
export type { PorchColumn, PorchPier } from './porch/porch-supports'
export { porchColumns, porchPiers } from './porch/porch-supports'
export {
  edgeKindsForForm,
  edgeKindsWithRidgeTurned,
  roofFormOf,
  roofFormsFor,
} from './roof/roof-form'
export type { RoofShape } from './roof/roof-shape-of'
export { roofShapeOf } from './roof/roof-shape-of'
export { endsJoiningAnotherRoof, roofEndsOnFloor } from './roof/ends-joining-another-roof'
export { subtractConvexPolygon, subtractConvexPolygons } from './geometry/convex-subtract'
export type { PlanRegion } from './geometry/region-difference'
export { regionsOutsideRings } from './geometry/regions-outside-rings'
export type { PlanEdge } from './geometry/ring-edges'
export { ringEdges, sideAlong, splitEdgesAlong, splitEdgesAlongRing } from './geometry/ring-edges'
export type { PlacedRoofBody } from './roof/placed-roof-bodies'
export { placedRoofBodies, placedRoofBodyOf } from './roof/placed-roof-bodies'
export type { HeightPlane, OwnedSurface } from './roof/roof-hidden-regions'
export { eaveHeightPlane, heightPlaneAt, hiddenRegions } from './roof/roof-hidden-regions'
export { visibleRoofFaces } from './roof/visible-roof-faces'
export { joinedRoofLines, ROOF_LINE_SAMPLE_MM } from './roof/joined-roof-lines'
export { joinedGableEndWalls } from './roof/joined-gable-end-walls'
export { joinedRoofEaves } from './roof/joined-roof-eaves'
export { deriveJoinedRoofGeometry } from './roof/joined-roof-geometry'
export { gableEdgesAboveAnotherRoof } from './roof/roof-notices'
export type {
  ChimneyExtent,
  ChimneyExtentContext,
  HouseOutlines,
  RoofHeightQuery,
} from './chimney/chimney-extent'
export { NO_ROOF_OVER, chimneyExtent } from './chimney/chimney-extent'
export { chimneyFootprintCorners } from './chimney/chimney-footprint'
export type { ChimneyPose } from './chimney/chimney-pose'
export type { ChimneyWallSnapQuery } from './chimney/chimney-wall-snap'
export type { WallFaceLine } from './chimney/wall-face-lines'
export { wallFaceLines } from './chimney/wall-face-lines'
export { chimneyPoseAgainstWall } from './chimney/chimney-wall-snap'
export type { TurnDirection } from './chimney/chimney-turn'
export { chimneyTurnStops, nextTurnStop } from './chimney/chimney-turn'
export type { ChimneyPlacement, ChimneyPlacementRefusal } from './chimney/chimney-placement'
export { chimneyPlacement, placedChimneyFootprint } from './chimney/chimney-placement'
export type { ChimneyCap, ChimneySceneNode } from './scene/chimney-scene-node'
export {
  CHIMNEY_CAP_HEIGHT_MM,
  CHIMNEY_CAP_OVERHANG_MM,
  CHIMNEY_NODE_PREFIX,
  chimneySelectionId,
  deriveChimneyNodes,
} from './scene/chimney-scene-node'
export type { ElementRef } from './elements/element-ref'
export { elementKey, parseElementKey, sameElement } from './elements/element-ref'
export type { ElementEditFields } from './elements/element-edit'
export {
  removableElements,
  translatableElements,
  withoutMissingElements,
} from './elements/element-edit'
export type { ElementHostFields } from './elements/element-host'
export type { ElementSceneNode } from './elements/element-scene-node'
export type {
  DerivationContext,
  ElementKind,
  ElementKindRegistry,
  NodeDeriver,
  RoomCutShape,
} from './elements/element-kind'
export { createElementKindRegistry } from './elements/element-kind'
export type { SceneGraphParts } from './scene/scene-graph-of'
export { sceneGraphOf } from './scene/scene-graph-of'
export { nodesOf } from './scene/nodes-of'
export { BAY_HIT_PRIORITY, BAY_KIND_ID, bayKind } from './scene/bay-kind'
export { facetWallId, facetWallIdPrefix, wallElementRef } from './scene/bay-node-id'
export type { BaySceneNode } from './scene/bay-scene-node'
export { CHIMNEY_KIND_ID, chimneyKind } from './scene/chimney-kind'
export { ROOF_KIND_ID, roofKind } from './scene/roof-kind'
export { elementPlanPrimitives } from './scene/element-plan-primitives'
export { withFinishTints } from './elements/finish-tints'
export { elementLabels, onePerElement, ownElementNodes } from './scene/element-labels'
export type { ElementLabelOptions } from './scene/element-labels'
export { BUILTIN_ELEMENT_KINDS } from './elements/builtin-kinds'
export type { PorchNodeContext, PorchSceneNode, PorchSurfaces } from './scene/porch-scene-node'
export { PORCH_NODE_PREFIX, isPorchSceneNode, porchSceneNode } from './scene/porch-scene-node'
export { porchFlightSurface } from './scene/porch-node-id'
export type { PorchFinishSurfaces } from './scene/porch-finish-surfaces'
export { porchFinishSurfaces } from './scene/porch-finish-surfaces'
export { porchBaseFallback } from './scene/porch-base-fallback'
export { porchFlightPrimitives } from './scene/porch-plan-lines'
export type { GhostPrism, PlacementGhost } from './scene/placement-ghost'
export type { SceneAim } from './scene/scene-aim'
export { PORCH_KIND_ID, porchKind } from './scene/porch-kind'
export type {
  PlacedPlanPrimitive,
  PlanContext,
  PlanInk,
  PlanLayer,
  PlanPrimitive,
  PlanStyle,
} from './elements/plan-primitive'
export {
  PLAN_INKS,
  PLAN_LAYERS,
  planPrimitivesInLayer,
  planPrimitivesWithoutLayer,
  planPrimitivesWithoutRoofLines,
} from './elements/plan-primitive'
export {
  BALUSTER_WIDTH_MM,
  PORCH_BOTTOM_RAIL_CLEARANCE_MM,
  PORCH_RAIL_DEPTH_MM,
  PORCH_RAIL_HEIGHT_MM,
  porchPlateHeight,
} from './porch/porch-dimensions'
export type { ElementHitFields } from './elements/element-hit'
export { polygonHitFields, segmentHitFields } from './elements/element-hit'
export { CHIMNEY_HIT_PRIORITY, chimneyHit } from './scene/chimney-hit'
export { ROOF_HIT_PRIORITY, roofHit } from './scene/roof-hit'
export { PORCH_HIT_PRIORITY, porchHit } from './scene/porch-hit'
export {
  WALL_HIT_PRIORITY,
  distancePastWallEnd,
  distanceToWallBody,
  wallHit,
} from './scene/wall-hit'
export { DIMENSION_HIT_PRIORITY, dimensionHit } from './scene/dimension-hit'
export { OPENING_HIT_PRIORITY, openingHit } from './scene/opening-hit'
export { FURNITURE_HIT_PRIORITY, furnitureHit } from './scene/furniture-hit'
export { stairFootprintPoint, stairFootprintCorners } from './scene/stair-footprint'
export { floorUnderlayTracePoints, underlayTracePoints } from './scene/underlay-trace-points'
export { STAIR_HIT_PRIORITY, stairHit } from './scene/stair-hit'
export { UNDERLAY_HIT_PRIORITY, underlayHit } from './scene/underlay-hit'
export { ROOM_HIT_PRIORITY, roomHit } from './scene/room-hit'
export type { ElementLabel, LabelContext } from './elements/element-label'
export { numberedLabel, ordinalWithinKey } from './elements/element-label'
export { chimneyLabel } from './scene/chimney-label'
export { roofLabel } from './scene/roof-label'
export { porchLabel } from './scene/porch-label'
export { wallLabel } from './scene/wall-label'
export { roomLabel } from './scene/room-label'
export { openingLabel } from './scene/opening-label'
export { dimensionLabel } from './scene/dimension-label'
export { stairLabel } from './scene/stair-label'
export { furnitureLabel } from './scene/furniture-label'
export { underlayLabel } from './scene/underlay-label'
export { WALL_KIND_ID, wallKind } from './scene/wall-kind'
export { ROOM_KIND_ID, roomKind } from './scene/room-kind'
export { OPENING_KIND_ID, openingKind } from './scene/opening-kind'
export { DIMENSION_KIND_ID, dimensionKind } from './scene/dimension-kind'
export { STAIR_KIND_ID, stairKind } from './scene/stair-kind'
export { FURNITURE_KIND_ID, furnitureKind } from './scene/furniture-kind'
export { UNDERLAY_KIND_ID, underlayKind } from './scene/underlay-kind'
