// ribbon — 1.0, part 3: the header ribbon (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { ref, watch, nextTick, computed } from 'vue'
import type { RibbonLook, RibbonPicture, Saved } from '../core/pages'
import { sizeFor } from '../core/watchLayout'
import { t } from '../words'   // NEW (0.31.0, GEM Layer's V3)
import { observeSize } from 'gem/widgets'
import type { WidgetSdk, GemContext } from 'gem/widgets'
import type { Channel } from '../core/items'
import type { LayoutSize } from '../core/watchLayout'
import type { Ledger } from '../core/memory'
import type { Ref, ComputedRef, ShallowRef, Reactive } from 'vue'

/** What Ribbon needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface RibbonDeps {
  readonly BANNER: { width: number; height: number; }
  readonly OPEN: number
  readonly channels: Ref<Channel[]>
  readonly gemCtx: GemContext
  readonly layoutSize: Ref<LayoutSize>
  readonly ledger: ShallowRef<Ledger, Ledger>
  readonly ledgerVersion: Ref<number, number>
  readonly picture: (url: string | undefined, size: { width: number; height: number }, prio?: number) => void
  readonly pictures: Reactive<Map<string, string>>
  readonly playingChannel: ComputedRef<Channel | undefined>
  readonly save: (patch: Partial<Saved>) => void
  readonly sdk: WidgetSdk | undefined
  readonly showSizeLayout: () => void
  readonly snack: (text: string) => void
  readonly yt: any
}

export function useRibbon(d: RibbonDeps) {
  // Across the top of GEM YT's pages: the banner of the creator you watched last (one of yours), your own picture, or the
  // theme's colours; the plaque on it. Per copy. Hidden when the widget is low.
  const ribbonLook = ref<RibbonLook>('banner')
  const ribbonPicture = ref<RibbonPicture | null>(null)
  const ribbonChannel = ref<string | null>(null)
  const RIBBON = { width: 1600, height: 265 }
  const rootEl = ref<HTMLElement | null>(null)
  const rootH = ref(1000)
  const rootW = ref(0)
  // 2026-12-03: GEM Layer's observeSize (with the widget's box, at the pace the page can take while it resizes); was its
  // own ResizeObserver. The layout for the widget's size changes when a resize ends (GEM Layer's settled box), not mid-drag.
  function fitSizeLayout() {
    const el = rootEl.value
    // 0.11.0: the layout for the widget's size (not before it's measured)
    if (!el || el.clientWidth <= 0) return
    const size = sizeFor(el.clientWidth, d.layoutSize.value)
    if (size !== d.layoutSize.value) { d.layoutSize.value = size; d.showSizeLayout() }
  }
  observeSize(rootEl, (_s, el) => {
    rootH.value = (el as HTMLElement).clientHeight
    rootW.value = (el as HTMLElement).clientWidth
    if (!d.gemCtx.settled.width) fitSizeLayout()        // outside GEM Layer (a preview): at once
  })
  watch(() => [d.gemCtx.settled.width, d.gemCtx.settled.height], () => nextTick(fitSizeLayout))
  const ribbonShown = computed(() => ribbonLook.value !== 'off' && rootH.value >= 420)
  watch(d.playingChannel, c => {
    if (!c || c.id === ribbonChannel.value) return
    ribbonChannel.value = c.id
    d.save({ ribbonChannel: c.id })
  })
  /** Whose banner: the last one watched, else the first of your channels with a banner */
  const ribbonOwner = computed(() => {
    void d.ledgerVersion.value
    const has = (id: string) => !!d.ledger.value.channels[id]?.banner
    const id = ribbonChannel.value && has(ribbonChannel.value) ? ribbonChannel.value : d.channels.value.find(c => has(c.id))?.id
    return id ? { id, name: d.channels.value.find(c => c.id === id)?.name, banner: d.ledger.value.channels[id]!.banner! } : null
  })
  /** The banner, made wide for the ribbon (only once GEM Layer read it this session); meanwhile the tiles' size */
  const ribbonBanner = ref<string | undefined>()
  watch(() => (ribbonShown.value && ribbonLook.value === 'banner' ? ribbonOwner.value?.banner : undefined), async src => {
    ribbonBanner.value = undefined
    if (!src || !d.yt) return
    d.picture(src, d.BANNER, d.OPEN)
    const r = await d.yt.image(src, RIBBON).catch(() => null)
    if (r?.ok && ribbonOwner.value?.banner === src) ribbonBanner.value = r.url
  }, { immediate: true })
  const ribbonImage = computed(() => {
    if (ribbonLook.value === 'picture') return ribbonPicture.value?.url
    if (ribbonLook.value !== 'banner') return undefined
    const src = ribbonOwner.value?.banner
    return ribbonBanner.value ?? (src ? d.pictures.get(src) : undefined)
  })
  function setRibbon(look: RibbonLook) {
    ribbonLook.value = look
    d.save({ ribbon: look })
  }
  /** Your picture: the file dialog, then GEM Layer makes it ribbon-sized and keeps it (the old one deleted) */
  async function chooseRibbonPicture() {
    const ui = (d.sdk as any)?.ui?.()
    if (!ui?.openFiles || !d.sdk?.mediaImageCreate) { d.snack(t('This GEM Layer can’t make pictures for GEM YT (it needs the Media permission).')); return }
    const paths: string[] | null = await ui.openFiles({ title: t('A picture for the ribbon'), filters: [{ label: t('Pictures'), extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tif', 'tiff'] }] })
    if (!paths?.length) return
    try {
      const img = await d.sdk.mediaImageCreate({ type: 'file', path: paths[0] } as any, { ...RIBBON, fit: 'cover', storage: 'persistent' })
      const old = ribbonPicture.value
      ribbonPicture.value = { assetId: img.assetId, url: img.url }
      ribbonLook.value = 'picture'
      d.save({ ribbon: 'picture', ribbonPicture: ribbonPicture.value })
      if (old && old.assetId !== img.assetId) void d.sdk.mediaImageDelete?.(old.assetId).catch(() => { })
    } catch (e: any) {
      d.snack(e?.code === 'E_FORMAT' || e?.code === 'E_NOT_IMAGE' ? t('GEM Layer can’t read that picture (JPEG, PNG, GIF, BMP or TIFF).') : t('The picture wasn’t made ({why}).', { why: e?.code ?? e?.message ?? e }))
    }
  }
  function ribbonMenu(ev: MouseEvent) {
    const ui = (d.sdk as any)?.ui?.()
    if (!ui?.openMenu) return
    const owner = ribbonOwner.value
    ui.openMenu({
      at: ev.type === 'contextmenu' ? ev : (ev.currentTarget as HTMLElement),
      label: t('The ribbon'),
      items: () => [
        { type: 'header', label: t('The ribbon') },
        { id: 'banner', label: t('The creator’s banner'), detail: owner?.name ? t('{name}: the last one you watched', { name: owner.name }) : t('The last creator you watched'), check: 'radio', checked: ribbonLook.value === 'banner' },
        { id: 'picture', label: ribbonPicture.value ? t('Your picture') : t('Your picture…'), detail: ribbonPicture.value ? undefined : t('Choose one on this computer'), check: 'radio', checked: ribbonLook.value === 'picture' },
        { id: 'theme', label: t('The theme’s colours'), check: 'radio', checked: ribbonLook.value === 'theme' },
        ...(ribbonPicture.value ? [{ id: 'another', label: t('Another picture…'), icon: '🖼' }] : []),
        { type: 'separator' },
        { id: 'off', label: t('Hide the ribbon'), icon: '✕', detail: t('The bar’s ▭ shows it again') },
      ],
      onToggle: (row: { id: string }) => pickRibbon(row.id),
      onPick: (row: { id: string }) => pickRibbon(row.id),
    })
  }
  function pickRibbon(id: string) {
    if (id === 'another' || (id === 'picture' && !ribbonPicture.value)) void chooseRibbonPicture()
    else if (id === 'banner' || id === 'picture' || id === 'theme' || id === 'off') setRibbon(id)
  }
  return { ribbonLook, ribbonPicture, ribbonChannel, rootEl, rootW, ribbonShown, ribbonOwner, ribbonImage, setRibbon, ribbonMenu }
}
