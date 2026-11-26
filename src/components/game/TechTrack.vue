<script setup lang="ts">
import { computed } from 'vue'
import { CARRY_FORESHADOW_AT, KNOWLEDGE_FIRST_TARGET } from '@/game/constants'
import { TECHS, TECH_ORDER } from '@/game/techs'
import type { GameState, TechId } from '@/game/types'

const props = defineProps<{
  state: GameState
  check: (id: TechId) => { ok: boolean; reason: string }
}>()

const emit = defineEmits<{ buy: [id: TechId] }>()

const nodes = computed(() =>
  TECH_ORDER.map((id, index) => {
    const def = TECHS[id]
    const owned = props.state.techs.includes(id)
    return {
      id,
      def,
      owned,
      index,
      check: props.check(id),
    }
  }),
)

const foreshadow = computed(
  () => props.state.flags.carryForeshadowed || props.state.knowledgeEarned >= CARRY_FORESHADOW_AT,
)
const prophet = computed(() => props.state.challenges.includes('knowledgeFirst'))
const knowledgeLine = computed(() => {
  const earned = Math.floor(props.state.knowledgeEarned)
  if (prophet.value) return `累计知识 ${earned} · 先知已达成`
  return `累计知识 ${earned} / ${KNOWLEDGE_FIRST_TARGET}（先知）`
})
</script>

<template>
  <section class="tech card">
    <div class="section-title">
      <span>知识轨道</span>
      <span class="pill">知识 {{ Math.floor(state.resources.knowledge) }} / 40</span>
    </div>
    <p class="tiny muted hint">
      {{ knowledgeLine }} ·
      非线性科技树：满足前置即可购买任意分支，不必按顺序。科技即时购买，不占建造队列，不直接给文明点。
    </p>

    <div class="track" role="list">
      <div
        v-for="node in nodes"
        :key="node.id"
        class="node"
        :class="{ owned: node.owned, available: !node.owned && node.check.ok }"
        role="listitem"
      >
        <div class="dot">
          <span v-if="node.owned" aria-hidden="true">✓</span>
          <span v-else aria-hidden="true">{{ node.index + 1 }}</span>
        </div>
        <div class="node-body">
          <div class="node-head">
            <strong>{{ node.def.name }}</strong>
            <span class="pill" :class="node.def.type === 'rule' ? 'gold' : ''">
              {{ node.def.type === 'rule' ? '规则' : '参数' }}
            </span>
            <span class="pill cost">知识 {{ node.def.cost }}</span>
          </div>
          <span class="tiny muted">{{ node.def.description }}</span>
          <span class="tiny muted effect">{{ node.def.effect }}</span>
          <span class="tiny req" :class="{ met: node.check.ok || node.owned }">
            {{ node.owned ? '已掌握' : node.def.requirement }}
          </span>
        </div>
        <div class="node-action">
          <span v-if="node.owned" class="owned-text tiny">已研究</span>
          <button
            v-else
            class="btn btn-small"
            :class="node.check.ok ? 'btn-primary' : 'btn-ghost'"
            :disabled="!node.check.ok"
            :title="node.check.reason"
            @click="emit('buy', node.id)"
          >
            {{ node.check.ok ? '购买' : node.check.reason }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="foreshadow" class="foreshadow">
      <span class="glyph" aria-hidden="true">ˑ ｜ ˑˑ</span>
      <div>
        <strong class="tiny">点与杠的计数传统</strong>
        <p class="tiny muted">
          萨满注意到，用点和杠可以记录越来越大的数目。这个传统将在下一个时代真正展开。
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tech {
  padding: 14px 16px 16px;
}

.hint {
  margin: 5px 0 8px;
}

.track {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin-top: 6px;
}

.node {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 0;
}

.dot {
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 700;
  background: var(--paper-deep);
  color: var(--ink-soft);
  z-index: 1;
}

.node.owned .dot {
  background: var(--jade-600);
  color: #fff;
}

.node.available .dot {
  background: var(--jade-100);
  color: var(--jade-700);
  border: 2px solid var(--jade-500);
}

.node-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.node-head {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.node-head strong {
  font-size: 13px;
  color: var(--jade-900);
}

.effect {
  opacity: 0.72;
}

.cost {
  background: #fff;
  border: 1px solid rgba(15, 76, 76, 0.1);
  color: var(--ink-soft);
}

.req {
  color: var(--danger);
}

.req.met {
  color: var(--jade-600);
}

.node-action {
  flex: none;
  max-width: 108px;
}

.node-action .btn {
  min-height: 30px;
  font-size: 10px;
  padding: 4px 9px;
}

.owned-text {
  color: var(--jade-600);
  font-weight: 700;
}

.foreshadow {
  display: flex;
  gap: 10px;
  margin-top: 6px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #f6eccb, #fbf6e8);
  border: 1px solid rgba(201, 162, 39, 0.24);
}

.glyph {
  font-size: 18px;
  color: #8a6b0f;
  font-weight: 700;
  white-space: nowrap;
}

.foreshadow p {
  margin: 2px 0 0;
}
</style>
