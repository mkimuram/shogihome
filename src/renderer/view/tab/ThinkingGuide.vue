<template>
  <div class="full column root">
    <div class="full column main">
      <div class="phase-header">{{ t.phase }}: {{ dummyData.phaseName }}</div>

      <div class="status-grid">
        <div
          v-for="(item, index) in dummyData.items"
          :key="index"
          class="status-item"
          :class="[item.priorityClass, item.advantageClass, { selected: selected === index }]"
          @click="selected = selected === index ? null : index"
        >
          <div class="status-label">
            <span>{{ item.label }}</span>
            <span class="priority-badge">{{ t.priority }}: {{ item.priority }}</span>
          </div>
          <div class="status-value">{{ item.value }}</div>
        </div>
      </div>

      <div v-if="selectedItem" class="detail-section">
        <div class="detail-title">{{ t.reasonForJudgment(selectedItem.label) }}</div>
        <div class="detail-text">{{ selectedItem.detail }}</div>
      </div>

      <div class="advice-section">
        <div class="advice-title">💡 {{ t.overallStrategy }}</div>
        <div class="advice-text">{{ dummyData.advice }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from "@/common/i18n";
import { computed, ref } from "vue";

const selected = ref<number | null>(null);
const dummyData = computed(() => t.thinkingGuideSample);

const selectedItem = computed(() => {
  return selected.value === null ? undefined : dummyData.value.items[selected.value];
});
</script>

<style scoped>
.root {
  color: var(--text-color);
  background-color: var(--text-bg-color);
  overflow: hidden;
}
.main {
  padding: 10px;
  overflow-y: auto;
}
.phase-header {
  font-size: 1.1em;
  font-weight: bold;
  margin-bottom: 15px;
  padding: 8px;
  background-color: var(--main-bg-color);
  color: var(--main-color);
  border-radius: 4px;
  border-left: 5px solid var(--main-color);
  text-align: left;
}
.status-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 15px;
}
.status-item {
  padding: 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
  text-align: left;
}
.status-item.selected {
  outline: 2px solid var(--main-color);
}

/* 優先順位別の枠線 */
.priority-1 {
  border: 4px double var(--text-color);
}
.priority-2 {
  border: 2px solid var(--text-color);
}
.priority-3 {
  border: 1px dashed var(--text-color);
}
.priority-4 {
  border: 1px solid var(--text-separator-color);
}

/* 有利・不利の背景色 (テーマへの親和性を高めるためrgbaを使用) */
.advantage-very-good {
  background-color: rgba(40, 167, 69, 0.2);
}
.advantage-good {
  background-color: rgba(40, 167, 69, 0.1);
}
.advantage-even {
  background-color: transparent;
}
.advantage-bad {
  background-color: rgba(220, 53, 69, 0.1);
}
.advantage-very-bad {
  background-color: rgba(220, 53, 69, 0.2);
}

.status-label {
  font-size: 0.8em;
  font-weight: bold;
  margin-bottom: 4px;
  display: flex;
  justify-content: space-between;
}
.priority-badge {
  font-size: 0.9em;
  opacity: 0.8;
}
.status-value {
  font-weight: bold;
  font-size: 1em;
}

.detail-section {
  background-color: var(--main-bg-color);
  color: var(--main-color);
  padding: 10px;
  border-radius: 4px;
  margin-bottom: 15px;
  text-align: left;
  border: 1px solid var(--main-color);
}
.detail-title {
  font-weight: bold;
  font-size: 0.9em;
  margin-bottom: 5px;
}
.detail-text {
  font-size: 0.85em;
  line-height: 1.4;
}

.advice-section {
  background-color: #e1f5fe;
  color: #01579b;
  border-left: 5px solid #0288d1;
  padding: 12px;
  border-radius: 4px;
  text-align: left;
}
.advice-title {
  font-weight: bold;
  margin-bottom: 5px;
}
.advice-text {
  font-size: 0.9em;
  line-height: 1.5;
  white-space: pre-wrap;
}
</style>
