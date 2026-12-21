// widgets/gem-weather/sample.ts
//
// NEW (2.3.3, 2026-12-21; GEM Shell B13: previews are samples): A SAMPLE FORECAST for a preview (Add widget,
// Appearance, the Skins page). A preview never reaches the network (GEM Shell refuses networkFetch there), so Weather
// answers its own requests from here: Montréal (entry.ts `preview.config` gives the preview copy that place), partly
// cloudy and 14°, a week ahead. The starter's dev page (preview/main.ts) uses the same answers.
import type { NetworkFetch, WeatherLocation } from './weather'

export const SAMPLE_LOCATION: WeatherLocation = { name: 'Montréal', region: 'Québec', country: 'Canada', latitude: 45.5, longitude: -73.6 }

/** Open-Meteo's answers, made up: the place search finds Montréal, the forecast is a mild week. */
export const sampleFetch: NetworkFetch = async (url: string) => {
  if (url.includes('geocoding'))
    return { ok: true, status: 200, json: async () => ({ results: [{ name: 'Montréal', admin1: 'Québec', country: 'Canada', latitude: 45.5, longitude: -73.6 }] }) }
  const dates = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10) })
  return {
    ok: true, status: 200, json: async () => ({
      timezone: 'UTC',
      current: { temperature_2m: 14, apparent_temperature: 12, weather_code: 2, is_day: 1 },
      daily: {
        time: dates, weather_code: [2, 61, 0, 2, 63, 3, 0], temperature_2m_max: [16, 13, 15, 17, 12, 11, 14],
        temperature_2m_min: [8, 7, 6, 9, 8, 5, 6], precipitation_probability_max: [15, 80, 5, 20, 90, 30, 5],
        wind_speed_10m_max: [12, 18, 9, 14, 21, 11, 8],
      },
    }),
  }
}
