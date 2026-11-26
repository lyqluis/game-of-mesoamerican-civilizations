<script setup lang="ts">
import { computed } from 'vue'
import { MAIN_NODES } from '@/game/events'
import type { MainNodeId } from '@/game/types'

const props = defineProps<{
  turn: number
  era: string
  mainTitle: string
  completedIds: MainNodeId[]
  availableIds?: MainNodeId[]
  turnsLeft: number
  statusText?: string
}>()

defineEmits<{ menu: [] }>()

const year = computed(() => 1500 - (props.turn - 1) * 20)
const completedSet = computed(() => new Set(props.completedIds))
const availableSet = computed(() => new Set(props.availableIds ?? []))
const segments = computed(() =>
  MAIN_NODES.map((node) => ({
    id: node.id,
    done: completedSet.value.has(node.id),
    current: availableSet.value.has(node.id),
  })),
)
const turnLabel = computed(() => props.statusText ?? `剩余 ${props.turnsLeft} 回合`)
</script>

<template>
  <header class="app-header">
    <div class="top-row">
      <div class="emblem" aria-hidden="true">
        <svg viewBox="0 0 48 48" role="img">
          <circle cx="24" cy="24" r="23" fill="#123f3a" stroke="#d6b354" stroke-width="2" />
          <path
            d="M24 8c7 4 11 10 11 17 0 8-5 14-11 17-6-3-11-9-11-17 0-7 4-13 11-17Z"
            fill="#2f927e"
          />
          <path d="M17 22c2-5 5-8 7-9 2 1 5 4 7 9-2-1-4-2-7-2s-5 1-7 2Z" fill="#f6f1e7" />
          <path d="M18 30c2 2 4 3 6 3s4-1 6-3" stroke="#f6f1e7" stroke-width="2" fill="none" />
        </svg>
      </div>
      <div class="titles">
        <h1>{{ era }}</h1>
        <p>第 {{ turn }} 回合 · 公元前 {{ year }} 年</p>
      </div>
      <button class="menu-btn" aria-label="打开菜单" @click="$emit('menu')">
        <span></span><span></span><span></span>
      </button>
    </div>

    <div class="objective">
      <div class="objective-title">
        <span class="flag" aria-hidden="true">▸</span>
        <strong>{{ mainTitle }}</strong>
      </div>
      <div class="segments" :aria-label="`主线进度 ${completedIds.length} / ${MAIN_NODES.length}`">
        <span
          v-for="segment in segments"
          :key="segment.id"
          class="segment"
          :class="{ done: segment.done, current: segment.current }"
        />
      </div>
      <span class="turns tiny">{{ turnLabel }}</span>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  padding: 12px 16px 10px;
  background: linear-gradient(180deg, #0f4c4c, #123f3a);
  color: #fff;
}

.top-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.emblem {
  width: 38px;
  height: 38px;
  flex: none;
}

.emblem svg {
  width: 100%;
  height: 100%;
  display: block;
}

.titles {
  flex: 1;
  min-width: 0;
}

.titles h1 {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.titles p {
  margin: 1px 0 0;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.68);
}

.menu-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.08);
}

.menu-btn span {
  width: 15px;
  height: 2px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.82);
}

.objective {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  align-items: center;
  gap: 8px;
}

.objective-title {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.flag {
  color: var(--gold-soft);
  font-size: 11px;
}

.objective-title strong {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.segments {
  display: flex;
  gap: 4px;
}

.segment {
  width: 15px;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
}

.segment.done {
  background: var(--gold-soft);
}

.segment.current {
  background: rgba(232, 212, 139, 0.55);
}

.turns {
  color: rgba(255, 255, 255, 0.58);
  white-space: nowrap;
}
</style>
