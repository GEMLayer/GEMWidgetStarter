import Widget from './Widget.vue'
import MoonPart from './MoonPart.vue'
import NowPart from './NowPart.vue'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Layer's two-tone set: claude/widget-icons-design.md)

export default {
  api: '1.0',
  id: 'gem-weather',
  displayName: 'GEM Weather',
  icon,   // NEW (2026-12-11): a picture the widget ships
  version: '2.4.0',   // 2.4.0 (2026-12-30, GEM Layer's V3): in GEM Layer's language (English, French): its views, tips, messages, the location setup, the conditions, the moon's phases, its settings and reasons (words.ts: sdk.i18n(); its French in locales/fr.json); its dates and times in GEM Layer's locale, the places found in its language. Its name stays GEM Weather. 2.3.3 (2026-12-21): in a preview (Add widget, Appearance, the Skins page) a sample forecast for Montréal (sample.ts, entry.ts preview.config): a preview never reaches the network (it was stuck on "select a city": GEM Layer B13). 2.3.2 (2026-12-13): its icon in colour where GEM Layer shows app icons (the GEM Dock: GEM Layer's icon colours, data-gem-tile / -main / -accent on icon.svg); the theme's two tones everywhere else. 2.3.1 (2026-12-13): no scrollbar when the box is a little short (8 x 7 cells): it tightens step by step until it fits (the Feels like / High / Low lines, then the region and heading, then tighter day cards). 2.3.0 (2026-12-13): over its sky the text and boxes are the skin's sky colours (new: Text, Secondary text, Panels over the sky, Text on a light chip), not the theme's: a light theme's dark text sat on a night sky; a calm sky before the weather is known; the backdrop a value of its skin (:backdrop). 2.2.2 (2026-12-05): its icons' colours without fallbacks (a part elsewhere wears Weather's skin). 2.2.1 (2026-12-02): its setup form's buttons and field are GEM Layer's controls (no tags: GEM Layer's untagged controls), the focus ring GEM Layer's, the temperature tile beside the Clock a slot of its own; its least size in px (140 x 36: one text line), so it can be one grid row high on any hub. 2.2.0 (2026-12-02): GEM Layer's conversion standard: its layout from GEM Layer's context (sizes: the strip is size S, the stacked layout size L; no measuring, no container queries, so a large text size picks the right layout), every box a user sees in its default skin with its hover, press, selected and disabled looks (switches, days, the strip's buttons and chips, the alert in its own colours, the location link), its colours read directly (the --weather-* names gone), GEM Layer's tooltip on the alert. 2.1.0 (2026-12-01): written with the skin API's new words (GEM Layer's claude/skin-api-pain-points-design.md): the weather and the night are two states of its root (every slot inside follows them), the night darkens any weather by itself (a brightness and a navy tint), a clear and a partly cloudy night are looks of their own (pairs: the partly cloudy night is back), its icon colours its own (#hex), its slots declared once (@slot). 2.0.0 (2026-12-01): GEM Layer skins dress it (the widget contract): its colours are its skin's (@colours weather in Widget.vue; the build gives this definition its customize), and the backdrop is a living sky drawn by the skin (clouds drifting in two layers, rain, snow, fog, the sun's rays, stars, a soft lightning flash in a storm, night over any weather), its pictures in skin-assets/. 1.7.1 (2026-11-29): GEM Clock's point is gem.clock.contribution (was gem.clock.complication): the moon phase and the temperature now provided there. 1.7.0 (2026-11-28): the temperature now as a contribution for GEM Clock (id 'now'): running as Weather (its network, settings and data), its own location chosen by clicking it. 1.6.1 (2026-11-28): the moon tile's text isn't selectable. 1.6.0 (2026-11-28): the moon phase as a contribution for GEM Clock (provides 'gem.clock.contribution', id 'moon': drawn by GEM Layer beside the clock's dial at size L, running as Weather; the date alone, no network). 1.5.2 (2026-11-14): layouts chosen as at 100 % text (no overflow at large text); GEM Layer's colours and font. 1.5.1: sizes follow Appearance (built with the Text size / Roundness step). 1.4.0 (2026-10-30): Detect my location (Geolocation); 1.5.0: settings in the control panel
  license: 'PolyForm-Noncommercial-1.0.0',
  Component: Widget,
  // 2.2.0 (2026-12-02): its size classes (px at 100 % text; GEM Layer computes them: useGemContext().size). S: the strip,
  // one grid row high (under 132 px); L: the current weather above the forecast (from 280 px high). Width never counts.
  sizes: { s: { below: { height: 132 } }, l: { from: { height: 280 } } },
  
  // Grid-first; sidebar uses the responsive layout. 1.3.0 (2026-10-28): one grid row high, and in the
  // toolbar, a compact strip (icon, temperature, condition, city, next days when wide enough).
  contexts: {
    grid: {
      minSize: { width: 140, height: 36 },   // 2.2.1: px (cells change with the hub's rows): the strip on one text line
      maxSize: { cols: 12, rows: 8 },
      defaultSize: { cols: 4, rows: 3 }
    },
    sidebar: {
      minHeight: 160
    },
    toolbar: {
      // Starts fixed at this width (the user can make it flexible); the strip fits any row height
      width: 300
    }
  },
  
  // 2.3.3: the preview copy's place (GEM Layer's previews: entry.ts preview.config over defaults); its forecast is
  // sample.ts's (keep the two places the same)
  preview: {
    config: { data: { location: { name: 'Montréal', region: 'Québec', country: 'Canada', latitude: 45.5, longitude: -73.6 } } }
  },

  defaults: {
    data: {},
    view: { units: 'C', coloredIcons: true, atmosphere: true, forecastDays: 3, refreshInterval: 900000 }
  },
  
  // 1.5.0 (GEM Layer 2026-10-30, control panel D4): for every Weather widget, on its page in Settings (sdk.settings()).
  settings: {
    fields: [
      { key: 'units', type: 'choice', label: 'Temperature', default: 'C',
        choices: [{ value: 'C', label: 'Celsius (°C)' }, { value: 'F', label: 'Fahrenheit (°F)' }] },
      { key: 'refreshMinutes', type: 'number', label: 'Refresh every', unit: 'minutes', min: 5, max: 120, step: 5,
        slider: true, default: 15, hint: 'How often the forecast is fetched again while a Weather widget is open.' },
      { key: 'coloredIcons', type: 'toggle', label: 'Coloured icons', default: true },
      { key: 'atmosphere', type: 'toggle', label: 'Weather backdrop', default: true,
        hint: 'A moving sky behind the widget that follows the weather and the time of day.' },
      { key: 'refreshNow', type: 'action', label: 'Refresh now', buttonLabel: 'Refresh every Weather widget',
        hint: 'Fetches the forecast again in every open Weather widget.' },
    ],
    groups: [
      { title: 'Display', keys: ['units', 'coloredIcons', 'atmosphere'] },
      { title: 'Updates', keys: ['refreshMinutes', 'refreshNow'] },
    ],
  },

  // 1.6.0 (GEM Layer 2026-11-28, W5-1a): parts for other widgets' points, run as Weather (its own grants and data)
  provides: [
    { point: 'gem.clock.contribution', id: 'moon', component: MoonPart, label: 'Moon phase' },
    { point: 'gem.clock.contribution', id: 'now', component: NowPart, label: 'Temperature now' },
  ],

  capabilities: [
    { cap: 'Network', reason: 'Searches locations and retrieves weather forecasts from Open-Meteo.' },
    { cap: 'Geolocation', reason: 'Finds the city you are in when you click "Detect my location".' },
  ]
}
