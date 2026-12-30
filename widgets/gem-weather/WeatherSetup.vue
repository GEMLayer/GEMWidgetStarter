<script setup lang="ts">
// widgets/weather/WeatherSetup.vue (1.3.0, 2026-10-28): choosing the weather's location. Shown in the
// widget when there is room, and in a popover from the compact strip (one grid row high, the toolbar),
// which has none. It only searches (props.search) and reports the place chosen (props.onChoose).
// 1.4.0 (2026-10-30): "Detect my location" (props.detect: GEM Layer's sdk.geolocate, the user's city).
import { ref, watch } from "vue";
import type { WeatherLocation } from "./weather";

const props = defineProps<{
  /** A location is set: the heading says "Change location" and Cancel shows. */
  hasLocation: boolean;
  search: (text: string) => Promise<WeatherLocation[]>;
  onChoose: (place: WeatherLocation) => void;
  /** 1.4.0: the user's city (absent: the shell has no location for widgets). Rejects with an Error carrying `code`. */
  detect?: () => Promise<WeatherLocation>;
  onCancel?: () => void;
  /** In a popover (the SDK passes it): framed on its own, with the widget's colors. */
  close?: () => void;
  /** NEW (2.4.0): Weather's words (words.ts), in GEM Layer's language; absent: the English. */
  t?: (text: string, vars?: Record<string, unknown>) => string;
}>();
const tr = (text: string, vars?: Record<string, unknown>): string =>
  props.t ? props.t(text, vars) : vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all)) : text;

const mode = ref<"choice" | "city">("choice");
const query = ref("");
const matches = ref<WeatherLocation[]>([]);
const searching = ref(false);
const searched = ref(false);
const error = ref("");
let generation = 0;
const detecting = ref(false);
const detectError = ref("");

/** What the user reads when detecting fails (codes: GEM Layer's sdk.geolocate). */
function detectMessage(e: unknown): string {
  switch ((e as { code?: string })?.code) {
    case "declined": return tr("Location wasn’t allowed. You can enter a city instead.");
    case "os-off": return tr("Location is turned off in the system settings. Enter a city, or turn it on and try again.");
    case "timeout": return tr("Finding your city took too long. Try again, or enter a city.");
    case "no-gesture": return tr("Click Detect my location to find your city.");
    default: return tr("Your city couldn’t be found. Enter a city instead.");
  }
}

async function runDetect() {
  if (!props.detect || detecting.value) return;
  detecting.value = true;
  detectError.value = "";
  try {
    props.onChoose(await props.detect());
  } catch (e) {
    detectError.value = detectMessage(e);
  } finally {
    detecting.value = false;
  }
}

const keyOf = (l: WeatherLocation) => `${l.latitude},${l.longitude}`;

watch(query, () => {
  generation++;
  searching.value = false;
  searched.value = false;
  matches.value = [];
  error.value = "";
});

async function run() {
  const text = query.value.trim();
  if (text.length < 2 || searching.value) return;
  const token = ++generation;
  searching.value = true;
  error.value = "";
  searched.value = false;
  matches.value = [];
  try {
    const result = await props.search(text);
    if (token === generation) {
      matches.value = result;
      searched.value = true;
    }
  } catch (e) {
    if (token === generation)
      error.value = e instanceof Error && "words" in e ? tr(String((e as { words: string }).words), (e as { vars?: Record<string, unknown> }).vars)
        : e instanceof Error ? e.message : tr("The search failed. Please try again.");
  } finally {
    if (token === generation) searching.value = false;
  }
}

function cancel() {
  if (props.onCancel) props.onCancel();
  else props.close?.();
}
</script>

<template>
  <div class="setup" :class="{ 'in-popover': !!close }">
    <div class="setup-heading">
      <h2>{{ hasLocation ? tr("Change location") : tr("Weather where you are") }}</h2>
      <button v-if="hasLocation || close" type="button" @click="cancel">{{ tr("Cancel") }}</button>
      <button v-else-if="mode === 'city'" type="button" @click="mode = 'choice'">{{ tr("Back") }}</button>
    </div>
    <div v-if="mode === 'choice'" class="location-choice">
      <div class="choice-buttons">
        <button v-if="detect" type="button" :disabled="detecting" @click="runDetect">{{ detecting ? tr("Finding your city…") : tr("Detect my location") }}</button>
        <button v-else type="button" disabled :aria-label="tr('Detect my location — unavailable in this shell')">{{ tr("Detect my location") }}</button>
        <button type="button" @click="mode = 'city'">{{ tr("Enter a city") }}</button>
      </div>
      <p v-if="detectError" role="alert">{{ detectError }}</p>
      <p v-else-if="detect" class="muted">{{ tr("Detecting finds the city you’re in, never your exact position.") }}</p>
      <p v-else class="muted">{{ tr("Automatic location isn’t available in this shell yet.") }}</p>
    </div>
    <template v-else>
      <form @submit.prevent="run">
        <label>{{ tr("City or postal code") }}<input v-model="query" autocomplete="off" :placeholder="tr('Search for a location')" /></label>
        <button type="submit" :disabled="searching || query.trim().length < 2">{{ searching ? tr("Searching…") : tr("Search") }}</button>
      </form>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-else-if="searched && !matches.length" role="status">{{ tr("No matching locations. Try a nearby city or add the country name.") }}</p>
      <ul v-if="matches.length" class="results">
        <li v-for="place in matches" :key="keyOf(place)">
          <button type="button" @click="onChoose(place)">
            <strong>{{ place.name }}</strong><span>{{ [place.region, place.country].filter(Boolean).join(", ") }}</span>
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
/* Moved from weather.css (1.3.0). 2.2.0: Weather's own colours (--my-*), in the widget and in its popover alike (GEM
   Shell gives a widget's popovers its skin and colours); the --setup-* aliases are gone. 2.2.1: its buttons and field
   are GEM Layer's controls (GEM Layer's claude/widget-boilerplate-design.md) */
.setup {
  color: var(--my-text);
}
.setup.in-popover {
  width: 300px;
  max-width: 100%;
  padding: 12px;
  box-sizing: border-box;
  font: 14px/1.4 "Segoe UI", sans-serif;
}
.setup button,
.setup input {
  font: inherit;
  color: inherit;
}
/* 2.2.1 (2026-12-02): its buttons and field are GEM Layer's controls (untagged: their look, their states and the focus
   ring are GEM Layer's control skin); here only their structure */
.setup button {
  cursor: pointer;
  padding: 5px 9px;
}
.setup button:disabled {
  cursor: default;
}
.setup h2,
.setup p {
  margin: 0;
}
.setup h2 {
  font-size: 14px;
  font-weight: 600;
}
.muted {
  color: var(--my-muted);
}
.setup-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.setup-heading button {
  font-size: 12px;
  padding: 3px 7px;
}
.choice-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.choice-buttons button {
  flex: 1;
  font-size: 12px;
}
.setup form {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 6px;
}
.setup label {
  display: block;
  flex: 1 1 140px;
  min-width: 0;
  font-size: 12px;
}
.setup input {
  display: block;
  min-width: 0;
  width: 100%;
  padding: 6px;
  margin-top: 3px;
  box-sizing: border-box;
}
.setup p {
  margin-top: 7px;
  font-size: 12px;
}
.results {
  padding: 0;
  margin: 8px 0;
  list-style: none;
  display: grid;
  gap: 4px;
}
.results button {
  width: 100%;
  text-align: left;
}
.results span {
  display: block;
  font-size: 12px;
  color: var(--my-muted);
}
</style>
