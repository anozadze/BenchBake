/// <reference types="vite/client" />

/** Build stamp injected by vite.config.ts `define` (8 hex chars of git SHA). */
declare const __BENCHBAKE_BUILD__: string;

/** Vite `?raw` imports (used by tests to read a public/ asset as text). */
declare module '*.js?raw' {
  const src: string;
  export default src;
}
