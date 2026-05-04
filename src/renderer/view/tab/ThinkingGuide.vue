<template>
  <div class="full column root">
    <div class="full column main">
      <div class="phase-header">{{ t.phase }}: {{ guide.phaseName }}</div>
      <div class="engine-status">
        <div>
          <span class="engine-status-label">USI解析: </span>
          <span>{{ engineStatusText }}</span>
        </div>
        <div class="engine-actions">
          <button class="thin" @click="onToggleResearch">
            {{ store.researchState === ResearchState.RUNNING ? t.endResearch : t.startResearch }}
          </button>
          <button class="thin" @click="onToggleMateSearch">
            {{ store.appState === AppState.MATE_SEARCH ? t.stopMateSearch : t.startMateSearch }}
          </button>
        </div>
      </div>

      <div class="status-grid">
        <div
          v-for="item in guide.items"
          :key="item.factor"
          class="status-item"
          :class="[item.priorityClass, item.advantageClass, { selected: selected === item.factor }]"
          @click="selected = selected === item.factor ? null : item.factor"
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
        <div class="advice-text">{{ guide.advice }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from "@/common/i18n";
import { ThinkingGuideAnalyzer, ThinkingGuideFactor } from "@/renderer/helpers/thinking_guide.js";
import type {
  ThinkingGuideContext,
  ThinkingGuideEngineLine,
} from "@/renderer/helpers/thinking_guide.js";
import type {
  RecordCustomData,
  SearchInfo,
  ThinkingGuideMateSearchInfo,
} from "@/renderer/record/manager.js";
import { useStore } from "@/renderer/store";
import type { USIInfo } from "@/renderer/store/usi.js";
import { AppState, ResearchState } from "@/common/control/state.js";
import { computed, ref } from "vue";
import { Color } from "tsshogi";

const store = useStore();
const analyzer = new ThinkingGuideAnalyzer();
const selected = ref<ThinkingGuideFactor | null>(null);
const guideContext = computed<ThinkingGuideContext>(() => {
  return {
    engineLines: [...monitorEngineLines.value, ...recordEngineLines.value],
  };
});
const guide = computed(() => analyzer.analyze(store.record, guideContext.value));

const engineStatusText = computed(() => {
  const line = guideContext.value.engineLines?.[0];
  if (line) {
    const depth = line.depth !== undefined ? ` 深さ${line.depth}` : "";
    let score = "";
    if (line.scoreMate !== undefined) {
      score = ` 詰み${line.scoreMate}`;
    } else if (line.noMate) {
      score = " 詰みなし";
    } else if (line.score !== undefined) {
      score = ` 評価値${line.score}`;
    }
    return `${line.sourceLabel || "USI解析"}に接続中${depth}${score}`;
  }
  if (store.appState === AppState.MATE_SEARCH) {
    return "詰み探索エンジンの応答待ちです";
  }
  if (store.researchState === ResearchState.RUNNING) {
    return "検討エンジンの応答待ちです";
  }
  return "未接続です。検討開始または詰み探索開始でエンジンを選択してください";
});

const monitorEngineLines = computed<ThinkingGuideEngineLine[]>(() => {
  const sfen = store.record.position.sfen;
  return store.usiMonitors.flatMap((monitor) =>
    monitor.latestInfo
      .filter((info) => info.position === sfen && (!info.multiPV || info.multiPV === 1))
      .map((info) => monitorInfoToEngineLine(monitor.name, info)),
  );
});

const recordEngineLines = computed<ThinkingGuideEngineLine[]>(() => {
  const data = store.record.current.customData as RecordCustomData | undefined;
  if (!data) {
    return [];
  }
  return [
    mateSearchInfoToEngineLine("思考ガイド詰み探索", data.thinkingGuideMateSearchInfo),
    searchInfoToEngineLine("棋譜内の検討情報", data.researchInfo),
    searchInfoToEngineLine("棋譜内の検討情報2", data.researchInfo2),
    searchInfoToEngineLine("棋譜内の検討情報3", data.researchInfo3),
    searchInfoToEngineLine("棋譜内の検討情報4", data.researchInfo4),
    searchInfoToEngineLine("棋譜内の対局情報", data.playerSearchInfo),
  ].filter((line): line is ThinkingGuideEngineLine => !!line);
});

const selectedItem = computed(() => {
  return selected.value === null
    ? undefined
    : guide.value.items.find((item) => item.factor === selected.value);
});

function monitorInfoToEngineLine(sourceLabel: string, info: USIInfo): ThinkingGuideEngineLine {
  return {
    sourceLabel,
    depth: info.depth,
    nodes: info.nodes,
    score: info.score,
    scoreMate: info.scoreMate,
    lowerBound: info.lowerBound,
    upperBound: info.upperBound,
    usiPV: info.pv,
  };
}

function mateSearchInfoToEngineLine(
  sourceLabel: string,
  searchInfo?: ThinkingGuideMateSearchInfo,
): ThinkingGuideEngineLine | undefined {
  if (!searchInfo) {
    return undefined;
  }
  const sign = store.record.position.color === Color.BLACK ? 1 : -1;
  return {
    sourceLabel: searchInfo.engineName ? `${sourceLabel}(${searchInfo.engineName})` : sourceLabel,
    scoreMate: searchInfo.mate !== undefined ? searchInfo.mate * sign : undefined,
    noMate: searchInfo.noMate,
    pv: searchInfo.pv,
  };
}

function searchInfoToEngineLine(
  sourceLabel: string,
  searchInfo?: SearchInfo,
): ThinkingGuideEngineLine | undefined {
  if (!searchInfo) {
    return undefined;
  }
  const sign = store.record.position.color === Color.BLACK ? 1 : -1;
  return {
    sourceLabel,
    depth: searchInfo.depth,
    nodes: searchInfo.nodes,
    score: searchInfo.score !== undefined ? searchInfo.score * sign : undefined,
    scoreMate: searchInfo.mate !== undefined ? searchInfo.mate * sign : undefined,
    pv: searchInfo.pv,
  };
}

function onToggleResearch() {
  if (store.researchState === ResearchState.RUNNING) {
    store.stopResearch();
  } else {
    store.showResearchDialog();
  }
}

function onToggleMateSearch() {
  if (store.appState === AppState.MATE_SEARCH) {
    store.stopMateSearch();
  } else {
    store.showMateSearchDialog();
  }
}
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
  margin-bottom: 10px;
  padding: 8px;
  background-color: var(--main-bg-color);
  color: var(--main-color);
  border-radius: 4px;
  border-left: 5px solid var(--main-color);
  text-align: left;
}
.engine-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 15px;
  padding: 8px;
  background-color: var(--main-bg-color);
  color: var(--main-color);
  border: 1px solid var(--text-separator-color);
  border-radius: 4px;
  text-align: left;
  font-size: 0.85em;
}
.engine-status-label {
  font-weight: bold;
}
.engine-actions {
  display: flex;
  gap: 6px;
  flex: 0 0 auto;
}
.engine-actions button {
  flex: 0 0 auto;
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
