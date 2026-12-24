// types/assets.d.ts
//
// NEW (2026-12-24, type check): a widget's icon imported as text (the starter's Vite build: '?inline'), for every widget's
// entry.ts (import icon from './icon.svg?inline'). A widget's own pictures declare their own (gem-video-club/assets.d.ts).
declare module '*.svg?inline' {
    const value: string
    export default value
}
