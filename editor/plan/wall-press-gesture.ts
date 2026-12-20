// The wall press tests still read the plan drag thresholds under the names they had when only the
// wall tool used them.
export {
  MOUSE_DRAG_THRESHOLD_PX as WALL_CLICK_THRESHOLD_PX,
  TOUCH_DRAG_THRESHOLD_PX as WALL_TOUCH_CLICK_THRESHOLD_PX,
  pressBecameDrag,
} from './drag-threshold'
