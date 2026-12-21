<script setup lang="ts">
// widgets/crash-test/Widget.vue: each button makes one kind of error; GEM Shell's page log (crash/pageLog.ts) should
// write it to the run's log as [widget crash-test]. The last line says what was done, so a report can be matched to it.
import { ref, computed } from 'vue'

const last = ref('Nothing yet.')
const broken = ref(false)
let n = 0
const stamp = () => `#${++n} at ${new Date().toLocaleTimeString()}`

function throwInClick() {
  last.value = `Threw in a click ${stamp()}`
  throw new Error(`Crash Test: thrown in a click handler ${n}`)
}
function rejectPromise() {
  last.value = `Rejected a promise ${stamp()}`
  void Promise.reject(new Error(`Crash Test: a promise nobody waits for ${n}`))
}
function throwInTimer() {
  last.value = `Will throw in a timer ${stamp()}`
  window.setTimeout(() => { throw new Error(`Crash Test: thrown in a timer ${n}`) }, 0)
}
function consoleLines() {
  last.value = `Wrote console lines ${stamp()}`
  console.warn(`Crash Test: a warning ${n}`)
  console.error(`Crash Test: an error message ${n}`, { detail: 'an object with it', n })
}
function breakRender() {
  last.value = `Broke the render ${stamp()}`
  broken.value = true
  window.setTimeout(() => { broken.value = false }, 1500)   // drawn again after
}
function flood() {
  last.value = `Flooded 1,000 errors ${stamp()} (the log keeps 400 in 10 s)`
  for (let i = 0; i < 1000; i++) console.error(`Crash Test: flood line ${i}`)
}

// The render's error: read only while broken (Vue's errorHandler gets it, "render function")
const badValue = computed(() => {
  if (broken.value) throw new Error(`Crash Test: thrown while drawing ${n}`)
  return ''
})
</script>

<template>
  <div class="ct">
    <p class="ct-title">Crash Test {{ badValue }}</p>
    <div class="ct-grid">
      <button type="button" @click="throwInClick">Throw in a click</button>
      <button type="button" @click="rejectPromise">Reject a promise</button>
      <button type="button" @click="throwInTimer">Throw in a timer</button>
      <button type="button" @click="consoleLines">Console warning + error</button>
      <button type="button" @click="breakRender">Break the render</button>
      <button type="button" @click="flood">Flood 1,000 errors</button>
    </div>
    <p class="ct-last" role="status">{{ last }}</p>
    <p class="ct-hint">Then: Settings ▸ Problem reports ▸ Report a problem, and look for "[widget crash-test]" in the report.</p>
  </div>
</template>

<style scoped>
.ct { display: flex; flex-direction: column; gap: 8px; padding: 12px; height: 100%; box-sizing: border-box; overflow: auto; }
.ct-title { margin: 0; font-weight: 600; }
.ct-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
.ct-last { margin: 0; }
.ct-hint { margin: 0; opacity: 0.7; font-size: 0.9em; }
</style>
