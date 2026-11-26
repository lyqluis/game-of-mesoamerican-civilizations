<script setup lang="ts">
import { computed } from 'vue'
import { CIVILIZATION_TARGET } from '@/game/constants'
import { MAIN_NODES, mainNodeStatus, mainNodeTitle } from '@/game/events'
import type { GameState, MainNodeId } from '@/game/types'

const props = defineProps<{
  state: GameState
  hasSave: boolean
}>()

defineEmits<{ reset: []; close: [] }>()

const progress = computed(() =>
  Math.min(100, (props.state.civilization / CIVILIZATION_TARGET) * 100),
)

function statusOf(id: MainNodeId) {
  return mainNodeStatus(props.state, id)
}

function prerequisiteLabel(id: MainNodeId): string {
  const node = MAIN_NODES.find((item) => item.id === id)
  if (!node || node.requires.length === 0) return ''
  return node.requires.map((required) => mainNodeTitle(required)).join('、')
}
</script>

<template>
  <div class="menu-overlay" role="dialog" aria-modal="true" aria-label="菜单">
    <section class="menu">
      <div class="head">
        <div>
          <span class="tiny muted">第一时代</span>
          <h2>奥尔梅克</h2>
        </div>
        <button class="close" aria-label="关闭菜单" @click="$emit('close')">×</button>
      </div>

      <div class="section-title">
        <span>时代进度</span>
        <span class="pill">{{ Math.round(state.civilization) }} / {{ CIVILIZATION_TARGET }}</span>
      </div>
      <div class="track">
        <div class="fill" :style="{ width: `${progress}%` }" />
      </div>
      <p class="tiny muted">
        第 {{ state.turn }} 回合 · 主线完成且达到
        {{ CIVILIZATION_TARGET }} 点开启玛雅之门；稍后进入可继续经营
      </p>

      <div class="nodes">
        <div
          v-for="node in MAIN_NODES"
          :key="node.id"
          class="node"
          :class="{
            done: statusOf(node.id) === 'completed',
            available: statusOf(node.id) === 'ready' || statusOf(node.id) === 'available',
            locked: statusOf(node.id) === 'locked',
          }"
        >
          <span class="name">{{ node.title }}</span>
          <span class="tiny muted">{{ node.trigger }}</span>
          <span v-if="statusOf(node.id) === 'locked'" class="tiny muted">
            前置：{{ prerequisiteLabel(node.id) || '—' }}
          </span>
          <span
            v-else-if="statusOf(node.id) === 'ready' || statusOf(node.id) === 'available'"
            class="tiny available-text"
          >
            可推进
          </span>
        </div>
      </div>

      <div class="divider" />

      <div class="save-info">
        <span class="tiny muted">{{ hasSave ? '进度已自动保存到本机' : '尚未保存' }}</span>
      </div>

      <button class="btn btn-ghost reset" @click="$emit('reset')">重新开始本时代</button>
    </section>
  </div>
</template>

<style scoped>
.menu-overlay {
  position: fixed;
  inset: 0;
  z-index: 65;
  background: rgba(10, 35, 33, 0.45);
  display: grid;
  place-items: center;
  padding: 16px;
}

.menu {
  width: min(430px, 100%);
  max-height: 88vh;
  overflow-y: auto;
  padding: 18px;
  background: var(--paper-soft);
  border-radius: 22px;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.head h2 {
  margin: 2px 0 0;
  font-size: 21px;
  color: var(--jade-900);
}

.close {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--paper);
  color: var(--ink-soft);
  font-size: 19px;
  line-height: 1;
}

.track {
  height: 8px;
  border-radius: 999px;
  background: var(--paper-deep);
  overflow: hidden;
  margin: 9px 0 5px;
}

.fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--jade-500), var(--gold));
  transition: width 0.3s ease;
}

.nodes {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}

.node {
  display: flex;
  flex-direction: column;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: var(--paper);
}

.node.done {
  opacity: 0.55;
}

.node.locked {
  opacity: 0.55;
}

.node.available {
  background: var(--jade-100);
}

.available-text {
  color: var(--jade-700);
}

.node .name {
  font-size: 12px;
  font-weight: 700;
  color: var(--jade-900);
}

.divider {
  height: 1px;
  margin: 14px 0;
  background: rgba(15, 76, 76, 0.1);
}

.save-info {
  margin-bottom: 10px;
}

.reset {
  width: 100%;
}
</style>
