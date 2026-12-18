<script setup lang="ts">
// widgets/a1-test/Widget.vue: writes one file, so GEM Shell asks for Write there (choose "Always": only lasting grants
// are kept across versions). BUILD tells the versions apart: change it, build again, and it's a new version.
import { ref, inject } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'

const BUILD = 'F'

const sdk = inject<WidgetSdk>('widgetSdk')
const path = ref('C:\\Users\\Public\\Documents\\gem-a1-test.txt')
const status = ref('Not written yet.')

async function write() {
  if (!sdk?.fsWriteText) { status.value = 'This GEM Shell has no fsWriteText.'; return }
  try {
    await sdk.fsWriteText(path.value, `Written by A1 Test, build ${BUILD}, ${new Date().toLocaleString()}\r\n`, { overwrite: true })
    status.value = `Written (build ${BUILD}).`
  } catch (err: any) {
    status.value = `Not written: ${err?.message ?? err}`
  }
}
</script>

<template>
  <div class="a1">
    <p class="a1-build">A1 Test, build {{ BUILD }}</p>
    <label class="a1-row">
      <span>File</span>
      <input v-model="path" class="a1-path" spellcheck="false" />
    </label>
    <button type="button" class="a1-write" @click="write">Write the file</button>
    <p class="a1-status" role="status">{{ status }}</p>
  </div>
</template>

<style scoped>
.a1 { display: flex; flex-direction: column; gap: 8px; padding: 12px; height: 100%; box-sizing: border-box; }
.a1-build { margin: 0; font-weight: 600; }
.a1-row { display: flex; gap: 8px; align-items: center; }
.a1-path { flex: 1; min-width: 0; }
.a1-write { align-self: flex-start; }
.a1-status { margin: 0; opacity: 0.8; }
</style>
