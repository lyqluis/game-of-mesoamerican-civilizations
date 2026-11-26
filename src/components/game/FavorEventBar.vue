<script setup lang="ts">
import { computed } from 'vue'
import { favorKindLabel } from '@/game/events'
import type { GameState } from '@/game/types'

const props = defineProps<{ state: GameState }>()

const latest = computed(
  () => props.state.favorEvents.log[props.state.favorEvents.log.length - 1] ?? null,
)
const kindLabel = computed(() => (latest.value ? favorKindLabel(latest.value.kind) : ''))
</script>

<template>
  <div v-if="latest" class="favor-event-bar" :class="latest.kind" role="status">
    <span class="kind">{{ kindLabel }}</span>
    <strong class="title">{{ latest.title }}</strong>
    <span class="result">{{ latest.result }}</span>
  </div>
</template>

<style scoped>
.favor-event-bar {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
  padding: 6px 16px;
  font-size: 10px;
  background: #f1f6f2;
  border-bottom: 1px solid rgba(15, 76, 76, 0.08);
  color: var(--ink-soft);
}

.favor-event-bar.omen {
  background: #edf5df;
}

.favor-event-bar.premonition {
  background: #fbf4dc;
}

.favor-event-bar.bad {
  background: #fbebe3;
}

.favor-event-bar.disaster {
  background: #f8dfda;
  color: var(--danger);
}

.kind {
  flex: none;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(15, 76, 76, 0.1);
  font-weight: 700;
}

.title {
  flex: none;
}

.result {
  min-width: 0;
}
</style>
