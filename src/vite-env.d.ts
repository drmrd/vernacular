/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Vite requires the VITE_ prefix to expose an environment value to the app.
  // eslint-disable-next-line @typescript-eslint/naming-convention
  readonly VITE_EXTRA_PACKS?: string
}
