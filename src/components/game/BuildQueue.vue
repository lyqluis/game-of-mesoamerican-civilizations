<script setup lang="ts">
import { computed } from 'vue'
import { BUILDINGS } from '@/game/buildings'
import type { BuildOrder } from '@/game/types'

const props = defineProps<{
  queue: BuildOrder[]
  slotsUsed: number
  slotsTotal: number
  buildLabor: number
}>()

defineEmits<{
  move: [uid: string, direction: -1 | 1]
  cancel: [uid: string]
}>()

const slots = computed(() => {
  const items: { order: BuildOrder | null; span: number }[] = []
  let used = 0
  for (const order of props.queue) {
    const def = BUILDINGS[order.id]
    items.push({ order, span: def.slots })
    used += def.slots
  }
  for (let i = used; i < props.slotsTotal; i += 1) {
    items.push({ order: null, span: 1 })
  }
  return items
})

function progressPct(order: BuildOrder): number {
  const def = BUILDINGS[order.id]
  return Math.min(100, (order.progress / def.progress) * 100)
}
</script>

<template>
  <section class="queue card">
    <div class="section-title">
      <span>建造队列</span>
      <span class="pill" :class="{ danger: slotsUsed > slotsTotal }">
        队列容量 {{ slotsUsed }} / {{ slotsTotal }}
      </span>
    </div>

    <div class="slots">
      <div
        v-for="(slot, index) in slots"
        :key="slot.order ? slot.order.uid : `empty-${index}`"
        class="slot"
        :class="{ empty: !slot.order, wide: slot.span > 1 }"
        :style="{ gridColumn: `span ${slot.span}` }"
      >
        <template v-if="slot.order">
          <span class="icon" aria-hidden="true">{{ BUILDINGS[slot.order.id].icon }}</span>
          <div class="body">
            <div class="line">
              <strong>{{ BUILDINGS[slot.order.id].name }}</strong>
              <span class="tiny muted">Lv.{{ slot.order.level }}</span>
            </div>
            <div class="track">
              <div class="fill" :style="{ width: `${progressPct(slot.order)}%` }" />
            </div>
            <span class="tiny muted">
              进度 {{ Math.round(slot.order.progress * 10) / 10 }} /
              {{ BUILDINGS[slot.order.id].progress }}
            </span>
          </div>
          <div class="order-btns">
            <button
              class="mini"
              aria-label="上移"
              :disabled="index === 0"
              @click="$emit('move', slot.order.uid, -1)"
            >
              ↑
            </button>
            <button
              class="mini"
              aria-label="下移"
              :disabled="index === slots.length - 1"
              @click="$emit('move', slot.order.uid, 1)"
            >
              ↓
            </button>
            <button
              class="mini cancel"
              :aria-label="`取消建造${BUILDINGS[slot.order.id].name}`"
              title="取消排程并全额返还已付资源"
              @click="$emit('cancel', slot.order.uid)"
            >
              ✕
            </button>
          </div>
        </template>
        <template v-else>
          <span class="empty-icon" aria-hidden="true">＋</span>
          <span class="tiny muted">空槽位</span>
        </template>
      </div>
    </div>

    <p class="tiny muted hint">
      建造劳动
      {{ buildLabor }} 点/回合，按队列顺序推进，溢出进度顺延。取消排程会全额返还已付资源，进度作废。
    </p>
  </section>
</template>

<style scoped>
.queue {
  padding: 14px 16px 16px;
}

.slots {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 10px;
}

.slot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  border-radius: var(--radius-md);
  background: var(--paper);
  border: 1px dashed transparent;
  min-height: 74px;
}

.slot.empty {
  justify-content: center;
  flex-direction: column;
  border-color: rgba(15, 76, 76, 0.16);
  color: var(--ink-soft);
  background: transparent;
}

.empty-icon {
  font-size: 20px;
  color: rgba(15, 76, 76, 0.3);
}

.icon {
  font-size: 22px;
  line-height: 1;
}

.body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.line {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 4px;
}

.line strong {
  font-size: 12px;
  color: var(--jade-900);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track {
  height: 5px;
  border-radius: 999px;
  background: var(--paper-deep);
  overflow: hidden;
}

.fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--jade-500), var(--jade-600));
}

.order-btns {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mini {
  width: 22px;
  height: 20px;
  border-radius: 6px;
  background: var(--jade-100);
  color: var(--jade-700);
  font-size: 11px;
  line-height: 1;
}

.mini.cancel {
  background: #f6dedb;
  color: var(--danger);
}

.mini:disabled {
  opacity: 0.3;
}

.hint {
  margin: 10px 0 0;
}
</style>
