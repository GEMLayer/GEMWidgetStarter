// widgets/gem-bugle/ears.ts
//
// NEW (0.20.0, 2026-12-07; claude/gem-bugle-features-design.md decision 5: "the ear (one-line weather) small, since the
// Weather widget exists"): the front page's ears, the two small boxes beside the nameplate.
//   Left, the weather: the place's temperature and sky now, and the day's high and low, from Open-Meteo (no key; the
//   Weather widget's source). The place is a setting (geocoded once, by Open-Meteo's own search), else the reader's
//   city asked of GEM Layer with a click on the ear (sdk.geolocate: Geolocation, after the reader's click, with consent).
//   Right, the sports: from the scores the Bugle already keeps (no request of its own): the reader's teams first (a
//   game on now, tonight's, last night's result), else a game on now or last night's first result.
import { t as tr, time as clock, words } from './words.ts'   // NEW (0.29.0, GEM Layer's V3; .ts: its tests run in plain Node)
import type { NetworkTextFetch } from './feeds'
import { readJson, record } from './desks/desk.ts'
import { scoreDays, type Game, type LeagueId, type ScoresDay } from './sports'

// ── The weather ear ────────────────────────────────────────────────────────────────────────────────────────────

export type EarPlace = { name: string; region?: string; country?: string; latitude: number; longitude: number }
export type EarReport = {
  fetchedAt: number
  /** The place's time zone (the day's high and low are its day's) */
  timezone: string
  temperature: number | null
  code: number | null
  isDay: boolean
  high: number | null
  low: number | null
}
/** Kept in config `weather-v1`: the city GEM Layer gave, the setting's place once found, the last report */
export type WeatherDoc = {
  version: 1
  located?: EarPlace
  /** The setting's text and the place Open-Meteo found for it (asked once per text) */
  query?: string
  found?: EarPlace | null
  report?: EarReport & { place: string }
}
export const WEATHER_DOCUMENT = 'weather-v1'
/** A report older than this is asked again (with the edition's refresh) */
export const WEATHER_STALE_MS = 30 * 60_000

const OPEN_METEO = 'Open-Meteo'
const num = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) ? v : null

export function validPlace(v: unknown): v is EarPlace {
  const p = record(v)
  return typeof p.name === 'string' && !!p.name.trim()
    && num(p.latitude) !== null && Math.abs(p.latitude) <= 90 && num(p.longitude) !== null && Math.abs(p.longitude) <= 180
}

/** The first place Open-Meteo's search finds for <text> ("Montréal", "Portland, Maine"); null when none. */
export async function findPlace(fetchText: NetworkTextFetch, text: string, language = 'en'): Promise<EarPlace | null> {
  const [name, ...rest] = text.split(',').map(part => part.trim()).filter(Boolean)
  if (!name) return null
  const params = new URLSearchParams({ name, count: '10', language: language.split('-')[0] || 'en', format: 'json' })
  const data = record(await readJson(fetchText, `https://geocoding-api.open-meteo.com/v1/search?${params}`, OPEN_METEO))
  const places = (Array.isArray(data.results) ? data.results : []).map((v: unknown) => {
    const r = record(v)
    return { name: r.name, region: typeof r.admin1 === 'string' ? r.admin1 : undefined, country: typeof r.country === 'string' ? r.country : undefined, latitude: r.latitude, longitude: r.longitude }
  }).filter(validPlace)
  // "Portland, Maine": the one whose region or country says the rest
  const hint = fold(rest.join(' '))
  return (hint && places.find(p => fold(`${p.region ?? ''} ${p.country ?? ''}`).includes(hint))) || places[0] || null
}

export async function fetchEarWeather(fetchText: NetworkTextFetch, place: EarPlace, now = Date.now()): Promise<EarReport> {
  const params = new URLSearchParams({
    latitude: String(place.latitude), longitude: String(place.longitude), timezone: 'auto', forecast_days: '1',
    temperature_unit: 'celsius', current: 'temperature_2m,weather_code,is_day', daily: 'temperature_2m_max,temperature_2m_min',
  })
  const data = record(await readJson(fetchText, `https://api.open-meteo.com/v1/forecast?${params}`, OPEN_METEO))
  if (data.error) throw new Error(tr('Open-Meteo couldn’t give this place’s weather.'))
  const current = record(data.current), daily = record(data.daily)
  return {
    fetchedAt: now,
    timezone: typeof data.timezone === 'string' ? data.timezone : 'UTC',
    temperature: num(current.temperature_2m),
    code: num(current.weather_code),
    isDay: current.is_day !== 0,
    high: num(Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max[0] : null),
    low: num(Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min[0] : null),
  }
}

/** The sky in a word or two (WMO codes, as the Weather widget reads them) */
export function skyWord(code: number | null, isDay = true): string {
  // CHANGED (0.29.0): in GEM Layer's language (made as it's shown)
  if (code === 0) return isDay ? tr('Sunny') : tr('Clear')
  if (code === 1) return isDay ? tr('Mostly sunny') : tr('Mostly clear')
  if (code === 2) return tr('Partly cloudy')
  if (code === 3) return tr('Overcast')
  if (code === 45 || code === 48) return tr('Fog')
  if (code !== null && [51, 53, 55, 56, 57].includes(code)) return tr('Drizzle')
  if (code !== null && [61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return code === 66 || code === 67 ? tr('Freezing rain') : tr('Rain')
  if (code !== null && [71, 73, 75, 77, 85, 86].includes(code)) return tr('Snow')
  if (code !== null && [95, 96, 99].includes(code)) return tr('Storms')
  return ''
}

export type TemperatureUnit = 'C' | 'F'
export const degrees = (value: number | null, unit: TemperatureUnit) =>
  value === null ? '—' : `${Math.round(unit === 'F' ? value * 9 / 5 + 32 : value)}°`.replace('-', '−')

/** An ear's three lines: its kicker, its line, its detail */
/** CHANGED (0.24.1): <lines>, the line split to stack (a game's two teams, one above the other: the ear is narrow) */
export type Ear = { kicker: string; line: string; lines?: string[]; detail?: string; title?: string }

export function weatherEar(report: (EarReport & { place: string }) | undefined, unit: TemperatureUnit): Ear | null {
  if (!report) return null
  const sky = skyWord(report.code, report.isDay)
  return {
    kicker: report.place,
    line: [degrees(report.temperature, unit), sky].filter(Boolean).join(' · '),
    detail: report.high === null && report.low === null ? undefined : tr('High {high} · low {low}', { high: degrees(report.high, unit), low: degrees(report.low, unit) }),
    title: tr('Weather from Open-Meteo, {time}', { time: clock(report.fetchedAt, { hour: 'numeric', minute: '2-digit' }) }),
  }
}

/** The place the ear shows: the setting's (once found) first, else the city GEM Layer gave */
export function earPlace(doc: WeatherDoc | undefined, setting: string): EarPlace | undefined {
  if (setting.trim()) return doc?.query === setting.trim() && doc.found ? doc.found : undefined
  return doc?.located
}

export function weatherDue(doc: WeatherDoc | undefined, place: EarPlace | undefined, now = Date.now()): boolean {
  if (!place) return false
  const r = doc?.report
  return !r || r.place !== place.name || now - r.fetchedAt > WEATHER_STALE_MS
}

export async function loadWeather(read?: (name: string) => Promise<unknown>): Promise<WeatherDoc | undefined> {
  try {
    const doc = record(await read?.(WEATHER_DOCUMENT))
    if (doc.version !== 1) return undefined
    return {
      version: 1,
      located: validPlace(doc.located) ? doc.located : undefined,
      query: typeof doc.query === 'string' ? doc.query : undefined,
      found: validPlace(doc.found) ? doc.found : doc.found === null ? null : undefined,
      report: doc.report && typeof record(doc.report).place === 'string' && num(record(doc.report).fetchedAt) !== null ? doc.report as WeatherDoc['report'] : undefined,
    }
  } catch { return undefined }
}

// ── The sports ear ─────────────────────────────────────────────────────────────────────────────────────────────

/** Lower case, no accents ("Montréal" and "montreal" alike) */
export const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** The setting's entries as written ("Montréal Canadiens, Expos"): the picker's (0.20.1) */
export function teamEntries(setting: unknown): string[] {
  return typeof setting === 'string' ? setting.split(/[,;\n]/).map(t => t.trim()).filter(t => t.length >= 2).slice(0, 12) : []
}

/**
 * CHANGED (0.20.1): a team's name to compare: folded, punctuation out, a club's trailing FC, SC or CF aside ("D.C.
 * United" is "dc united"; "Atlanta United FC" is "atlanta united", however the scores spell it)
 */
export const teamKey = (text: string) => fold(text).replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim().replace(/ (fc|sc|cf)$/, '')

/** The reader's teams, from the setting ("Canadiens, Expos"; a city, a name or an abbreviation) */
export function teamsOf(setting: unknown): string[] {
  return teamEntries(setting).map(teamKey).filter(t => t.length >= 2)
}

function plays(game: Game, teams: string[]): boolean {
  return teams.some(team => [game.away, game.home].some(side =>
    teamKey(side.short) === team || teamKey(side.name) === team || ` ${teamKey(side.full)} `.includes(` ${team} `)))
}

// 0.29.0: words (in French the NHL is « LNH », the CFL « LCF »), translated where shown
const LABEL: Record<LeagueId, string> = { nhl: words('NHL'), mlb: words('MLB'), nfl: words('NFL'), nba: words('NBA'), mls: words('MLS'), cfl: words('CFL') }

/** "Canadiens 4, Maple Leafs 2": the winner first once it's over, else away then home */
function scoreLine(game: Game): string {
  return scoreLines(game).join(', ')
}
/** 0.24.1: the same, a team a line */
function scoreLines(game: Game): string[] {
  const [first, second] = game.state === 'final' && game.home.winner ? [game.home, game.away] : [game.away, game.home]
  return [`${first.name} ${first.score ?? 0}`, `${second.name} ${second.score ?? 0}`]
}

export function sportsEar(day: ScoresDay | undefined, leagues: readonly LeagueId[], teams: string[], now = Date.now()): Ear | null {
  if (!day) return null
  const { today, yesterday } = scoreDays(now)
  const games = leagues.flatMap(id => day.boards.find(b => b.league === id)?.games ?? [])
  const mine = teams.length ? games.filter(g => plays(g, teams)) : []
  const time = (g: Game) => g.startsAt ? clock(g.startsAt, { hour: 'numeric', minute: '2-digit' }) : g.detail && tr(g.detail)
  const live = (list: Game[]) => list.find(g => g.state === 'live')
  const final = (list: Game[], date: string) => list.find(g => g.state === 'final' && g.dateKey === date)
  const ahead = (list: Game[]) => list.find(g => g.state === 'scheduled' && g.dateKey === today)

  // CHANGED (0.29.0): in GEM Layer's language (a game's detail: its source's words, the known ones translated)
  const now_ = (g: Game): Ear => ({ kicker: `${tr('Now')} · ${tr(LABEL[g.league])}`, line: scoreLine(g), lines: scoreLines(g), detail: g.detail && tr(g.detail) })
  const over = (g: Game, when: string): Ear => ({ kicker: `${tr(when)} · ${tr(LABEL[g.league])}`, line: scoreLine(g), lines: scoreLines(g), detail: g.detail ? tr(g.detail) : tr('Final') })
  const tonight = (g: Game): Ear => ({
    kicker: `${g.startsAt && new Date(g.startsAt).getHours() >= 17 ? tr('Tonight') : tr('Today')} · ${tr(LABEL[g.league])}`,
    line: tr('{away} at {home}', { away: g.away.name, home: g.home.name }),
    lines: [g.away.name, tr('at {home}', { home: g.home.name })],
    detail: time(g),
  })

  if (mine.length) {
    const g = live(mine)
    if (g) return now_(g)
    const t = final(mine, today)
    if (t) return over(t, words('Today'))
    const a = ahead(mine)
    if (a) return tonight(a)
    const y = final(mine, yesterday)
    if (y) return over(y, words('Last night'))
  }
  const g = live(games)
  if (g) return now_(g)
  const y = final(games, yesterday) ?? final(games, today)
  if (y) return over(y, y.dateKey === today ? words('Today') : words('Last night'))
  const a = ahead(games)
  return a ? tonight(a) : null
}
