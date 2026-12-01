# bridge/

React Three Fiber glue and the React adapters over `session/`. A React context gives the
editor session to the tree, and `SceneCanvas` mounts the R3F canvas (WebGPU, with an
accessible fallback). `SettingsProvider`, `useSettingsService`, and `useSetting` give the settings
service of `session/` to the editor. This layer imports `@react-three/fiber` and `engine`, never
`three` directly. Depends on `core/`, `session/`, and `engine/`. See ADR-0019, ADR-0175,
ADR-0180, and the design specification, sections 6 and 7.1.
