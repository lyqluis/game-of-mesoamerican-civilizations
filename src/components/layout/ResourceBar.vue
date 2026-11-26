<script setup lang="ts">
import { RESOURCE_ICONS, RESOURCE_LABELS } from '@/game/constants'
import type { ResourceKey, Resources } from '@/game/types'

defineProps<{
  resources: Resources
  population: number
  housing: number
  caps: Record<ResourceKey, number>
}>()

const keys: ResourceKey[] = ['corn', 'materials', 'tools', 'knowledge']
</script>

<template>
  <section class="resource-bar">
    <div v-for="key in keys" :key="key" class="resource" :class="{ empty: resources[key] <= 0 }">
      <span class="icon" aria-hidden="true">{{ RESOURCE_ICONS[key] }}</span>
      <div class="meta">
        <span class="label">{{ RESOURCE_LABELS[key] }}</span>
        <span class="value">
          {{ Math.floor(resources[key]) }}<i>/{{ caps[key] }}</i>
        </span>
      </div>
    </div>
    <div class="resource population">
      <span class="icon" aria-hidden="true">👥</span>
      <div class="meta">
        <span class="label">人口</span>
        <span class="value"
          >{{ population }}<i>/{{ housing }}</i></span
        >
      </div>
    </div>
  </section>
</template>

<style scoped>
.resource-bar {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
  padding: 10px 14px;
  background: var(--paper-soft);
  border-bottom: 1px solid rgba(15, 76, 76, 0.06);
}

.resource {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  background: var(--paper);
  min-width: 0;
}

.resource.empty .value {
  color: var(--danger);
}

.icon {
  font-size: 15px;
  line-height: 1;
  flex: none;
}

.meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.label {
  font-size: 9px;
  color: var(--ink-soft);
}

.value {
  font-size: 12px;
  font-weight: 700;
  color: var(--jade-900);
  white-space: nowrap;
}

.value i {
  font-style: normal;
  font-size: 9px;
  font-weight: 500;
  color: var(--ink-soft);
}
</style>
