<script setup lang="ts">
export type TabKey = 'overview' | 'build' | 'tech' | 'events'

defineProps<{
  active: TabKey
  alert: boolean
}>()

defineEmits<{ select: [tab: TabKey] }>()

const tabs: { key: TabKey; label: string; icon: string }[] = [
  { key: 'overview', label: '经营', icon: '🏠' },
  { key: 'build', label: '建造', icon: '🏗️' },
  { key: 'tech', label: '科技', icon: '🌀' },
  { key: 'events', label: '事件记录', icon: '📜' },
]
</script>

<template>
  <nav class="bottom-nav" aria-label="主导航">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      class="tab"
      :class="{ active: active === tab.key }"
      :aria-current="active === tab.key ? 'page' : undefined"
      @click="$emit('select', tab.key)"
    >
      <span class="icon" aria-hidden="true">{{ tab.icon }}</span>
      <span class="label">{{ tab.label }}</span>
      <span v-if="tab.key === 'events' && alert" class="dot" aria-label="有待处理事件" />
    </button>
  </nav>
</template>

<style scoped>
.bottom-nav {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2px;
  padding: 6px 8px calc(8px + env(safe-area-inset-bottom));
  background: var(--paper-soft);
  border-top: 1px solid rgba(15, 76, 76, 0.1);
}

.tab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 2px;
  border-radius: var(--radius-sm);
  color: var(--ink-soft);
  min-height: 48px;
}

.tab.active {
  color: var(--jade-700);
  background: var(--jade-100);
}

.icon {
  font-size: 17px;
  line-height: 1;
}

.label {
  font-size: 10px;
  font-weight: 600;
}

.dot {
  position: absolute;
  top: 4px;
  right: calc(50% - 16px);
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--clay);
}
</style>
