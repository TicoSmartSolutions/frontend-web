/// <reference types="vite/client" />

/** Build-time variables injected by Vite (see `.env.example`). */
interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_GATEWAY_SDK_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
