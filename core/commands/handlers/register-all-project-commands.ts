import type { ElementKindRegistry } from '../../elements/element-kind'
import type { Project } from '../../model/types'
import type { CommandRegistry } from '../command-registry'
import type { ProjectCommandMap } from '../project-command-map'
import { bindRoomRecordsInEveryHandler } from '../room-record-binding'
import { registerBayCommands } from './bay-command-handlers'
import { registerChimneyCommands } from './chimney-commands'
import { registerDimensionCommands } from './dimension-commands'
import { registerElementCommands } from './element-commands'
import { registerEntranceCommands } from './entrance-commands'
import { registerEnvironmentSceneCommands } from './environment-scene-commands'
import { registerFinishRegionCommands } from './finish-region-commands'
import { registerFurnitureCommands } from './furniture-commands'
import { registerFurnitureElevationAndFitCommands } from './furniture-elevation-and-fit-commands'
import { registerOpeningCommands } from './opening-commands'
import { registerOpeningLightCommands } from './opening-light-commands'
import { registerPaintCommands } from './paint-commands'
import { registerPaletteCommands } from './palette-commands'
import { registerPorchCommands } from './porch-command-handlers'
import { registerProjectCommands } from './project-command-handlers'
import { registerRoofCommands } from './roof-command-handlers'
import { registerRoomCommands } from './room-commands'
import { registerSiteCommands } from './site-commands'
import { registerStairCommands } from './stair-commands'
import { registerTransformCommands } from './transform-commands'
import { registerUnderlayCommands } from './underlay-commands'
import { registerWallCommands } from './wall-commands'

export function registerAllProjectCommands(
  registry: CommandRegistry<Project, ProjectCommandMap>,
  kinds: ElementKindRegistry,
): CommandRegistry<Project, ProjectCommandMap> {
  registerProjectCommands(registry)
  registerPaletteCommands(registry)
  registerWallCommands(registry)
  registerRoomCommands(registry)
  registerUnderlayCommands(registry)
  registerOpeningCommands(registry)
  registerFurnitureCommands(registry)
  registerFurnitureElevationAndFitCommands(registry)
  registerDimensionCommands(registry)
  registerStairCommands(registry)
  registerRoofCommands(registry)
  registerPorchCommands(registry)
  registerBayCommands(registry)
  registerChimneyCommands(registry)
  registerTransformCommands(registry)
  registerPaintCommands(registry)
  registerFinishRegionCommands(registry)
  registerSiteCommands(registry)
  registerEnvironmentSceneCommands(registry)
  registerEntranceCommands(registry)
  registerOpeningLightCommands(registry)
  registerElementCommands(registry, kinds)
  bindRoomRecordsInEveryHandler(registry)
  return registry
}
