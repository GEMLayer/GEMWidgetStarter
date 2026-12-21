import { createApp, h, readonly, ref } from 'vue'
import Widget from '../Widget.vue'
import type { WeatherConfig } from '../weather'
import { SAMPLE_LOCATION, sampleFetch } from '../sample'

const params = new URLSearchParams(location.search)
const previewRoot = document.querySelector<HTMLElement>('#widget')
const previewWidth = Number(params.get('width'))
const previewHeight = Number(params.get('height'))
if (previewRoot && Number.isFinite(previewWidth) && previewWidth > 0)
  previewRoot.style.width = `${previewWidth}px`
if (previewRoot && Number.isFinite(previewHeight) && previewHeight > 0)
  previewRoot.style.height = `${previewHeight}px`
const boxWidth = previewWidth > 0 ? previewWidth : 320
const boxHeight = previewHeight > 0 ? previewHeight : 240
const config = ref<WeatherConfig>({ data: params.has('setup') ? {} : { location: SAMPLE_LOCATION }, view: { units: 'C', coloredIcons: true, atmosphere: true } })
let fail = false
Object.assign(window, { weatherPreview: { fail: (value: boolean) => { fail = value }, setUnits: (units: 'C' | 'F') => { config.value = { ...config.value, view: { ...config.value.view, units } } } } })
createApp({ setup() { return () => h(Widget, { config: config.value, onEvent: (event: { payload: WeatherConfig }) => { config.value = event.payload } }) } })
  // Preview stand-in only; the real shell owns this global directive.
  .directive('gem-tooltip', {
    mounted(el, binding) { el.title = `${binding.value.content}\n${binding.value.detail ?? ''}` },
    updated(el, binding) { el.title = `${binding.value.content}\n${binding.value.detail ?? ''}` },
  })
  .provide('widgetSdk', { networkFetch: async (url: string) => {
    if (fail) throw new Error('Simulated network failure')
    return sampleFetch(url)   // 2.3.3: the same answers as GEM Shell's previews (../sample.ts)
  } })
  // 2.2.0: GEM Shell's context, as WidgetHost gives it, with Weather's sizes (entry.ts: S under 132 px high, L from 280);
  // ?width= / ?height= (the box at 100 % text), ?context=toolbar|sidebar
  .provide('gemContext', readonly({
    size: boxHeight < 132 ? 's' : boxHeight >= 280 ? 'l' : 'm',
    shape: boxWidth / boxHeight >= 7 / 5 ? 'wide' : boxWidth / boxHeight <= 5 / 7 ? 'tall' : 'square',
    place: params.get('context') ?? 'grid',
    variant: {},
    box: { width: boxWidth, height: boxHeight },
  }))
  .mount('#widget')
