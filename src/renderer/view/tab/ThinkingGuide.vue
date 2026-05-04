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
          <div class="comparison-table">
            <div class="comparison-row comparison-head">
              <div>評価軸</div>
              <div>自分</div>
              <div>相手</div>
            </div>
            <div v-for="comparison in item.comparisons" :key="comparison.id" class="comparison-row">
              <div
                class="comparison-label"
                :class="`comparison-cell-${comparisonResultStatus(comparison)}`"
              >
                {{ comparison.label }}
              </div>
              <div class="comparison-side" :class="`comparison-cell-${comparison.self.status}`">
                {{ comparison.self.text }}
              </div>
              <div class="comparison-side" :class="`comparison-cell-${comparison.opponent.status}`">
                {{ comparison.opponent.text }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="selectedItem" class="detail-section">
        <div class="detail-title">{{ t.reasonForJudgment(selectedItem.label) }}</div>
        <div class="detail-text">{{ selectedItem.detail }}</div>
      </div>

      <div class="advice-section">
        <div class="advice-title">{{ t.overallStrategy }}</div>
        <div class="advice-meta">
          <span class="advice-category">
            {{ t.thinkingGuideAdviceCategories[guide.advice.category] }}
          </span>
          <span class="advice-confidence">
            {{ t.thinkingGuideAdviceConfidence[guide.advice.confidence] }}
          </span>
        </div>
        <div v-if="policyReasonItems.length !== 0" class="reason-factor-list">
          <span
            v-for="item in policyReasonItems"
            :key="item.factor"
            class="reason-factor-chip"
            :class="item.advantageClass"
          >
            <span class="reason-factor-label">{{ item.label }}</span>
            <span class="reason-factor-value">{{ item.value }}</span>
          </span>
        </div>
        <div v-if="guide.policy.engineReference" class="engine-reference">
          <span class="engine-reference-label">参考読み筋</span>
          <span>{{ guide.policy.engineReference }}</span>
        </div>
        <div class="advice-text">{{ guide.advice.summary }}</div>
        <div class="advice-block">
          <div class="advice-block-title">{{ t.thinkingGuideAdviceReasons }}</div>
          <ul class="advice-list">
            <li v-for="reason in guide.advice.reasons" :key="reason">{{ reason }}</li>
          </ul>
        </div>
        <div class="advice-block">
          <div class="advice-block-title">{{ t.thinkingGuideAdviceNextFocus }}</div>
          <div class="focus-list">
            <span v-for="focus in guide.advice.nextFocus" :key="focus" class="focus-item">
              {{ focus }}
            </span>
          </div>
        </div>
        <div v-if="guide.advice.cautions.length !== 0" class="advice-block caution-block">
          <div class="advice-block-title">{{ t.thinkingGuideAdviceCautions }}</div>
          <ul class="advice-list">
            <li v-for="caution in guide.advice.cautions" :key="caution">{{ caution }}</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from "@/common/i18n";
import { ThinkingGuideAnalyzer, ThinkingGuideFactor } from "@/renderer/helpers/thinking_guide.js";
import type {
  ThinkingGuideComparison,
  ThinkingGuideContext,
  ThinkingGuideEngineLine,
  ThinkingGuideItem,
  ThinkingGuideSideStatus,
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

const policyReasonItems = computed(() => {
  return guide.value.policy.reasonFactors
    .map((factor) => guide.value.items.find((item) => item.factor === factor))
    .filter((item): item is ThinkingGuideItem => item !== undefined);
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

function comparisonResultStatus(comparison: ThinkingGuideComparison): ThinkingGuideSideStatus {
  const diff = statusScore(comparison.self.status) - statusScore(comparison.opponent.status);
  if (diff >= 3) {
    return "very-good";
  }
  if (diff >= 1) {
    return "good";
  }
  if (diff <= -3) {
    return "very-bad";
  }
  if (diff <= -1) {
    return "bad";
  }
  return "neutral";
}

function statusScore(status: ThinkingGuideSideStatus): number {
  switch (status) {
    case "very-good":
      return 2;
    case "good":
      return 1;
    case "neutral":
    case "thin":
    case "unknown":
      return 0;
    case "bad":
      return -1;
    case "very-bad":
      return -2;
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
  gap: 8px;
  margin-bottom: 15px;
}
.status-item {
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
  text-align: left;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08);
}
.status-item.selected {
  outline: 2px solid var(--main-color);
}

/* 優先順位別の枠線 */
.priority-1 {
  border: 4px double color-mix(in srgb, var(--text-color) 82%, var(--main-color));
}
.priority-2 {
  border: 2px solid color-mix(in srgb, var(--text-color) 78%, var(--main-color));
}
.priority-3 {
  border: 1px dashed color-mix(in srgb, var(--text-color) 72%, var(--main-color));
}
.priority-4 {
  border: 1px solid color-mix(in srgb, var(--text-separator-color) 65%, var(--text-color));
}

/* 有利・不利の背景色 (テーマへの親和性を高めるためrgbaを使用) */
.advantage-very-good {
  background-color: rgba(20, 128, 68, 0.24);
  box-shadow:
    inset 5px 0 0 #148044,
    inset 0 0 0 1px rgba(20, 128, 68, 0.35);
}
.advantage-good {
  background-color: rgba(20, 128, 68, 0.15);
  box-shadow:
    inset 5px 0 0 #2f9e44,
    inset 0 0 0 1px rgba(20, 128, 68, 0.22);
}
.advantage-even {
  background-color: transparent;
}
.advantage-bad {
  background-color: rgba(201, 42, 42, 0.15);
  box-shadow:
    inset 5px 0 0 #c92a2a,
    inset 0 0 0 1px rgba(201, 42, 42, 0.22);
}
.advantage-very-bad {
  background-color: rgba(201, 42, 42, 0.24);
  box-shadow:
    inset 5px 0 0 #a61e1e,
    inset 0 0 0 1px rgba(201, 42, 42, 0.35);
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
  font-size: 0.95em;
  margin-bottom: 6px;
}
.comparison-table {
  display: grid;
  gap: 1px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--text-separator-color) 60%, var(--text-color));
  border-radius: 4px;
  background-color: color-mix(in srgb, var(--text-separator-color) 65%, var(--text-color));
  font-size: 0.74em;
}
.comparison-row {
  display: grid;
  grid-template-columns: minmax(58px, 0.5fr) minmax(0, 1.35fr) minmax(0, 1.35fr);
  gap: 1px;
  background-color: var(--text-separator-color);
}
.comparison-row > div {
  min-width: 0;
  padding: 4px 5px;
  background-color: var(--text-bg-color);
}
.comparison-head > div {
  background-color: color-mix(in srgb, var(--text-bg-color) 88%, var(--text-color));
  color: var(--text-color);
  font-weight: bold;
  border-bottom: 1px solid color-mix(in srgb, var(--text-separator-color) 55%, var(--text-color));
}
.comparison-label {
  font-weight: bold;
  border-left: 4px solid transparent;
}
.comparison-side {
  border-left: 4px solid transparent;
  line-height: 1.3;
}
.comparison-cell-very-good {
  border-left-color: #148044;
}
.comparison-cell-good {
  border-left-color: #2f9e44;
}
.comparison-cell-neutral,
.comparison-cell-unknown {
  border-left-color: color-mix(in srgb, var(--text-separator-color) 60%, var(--text-color));
}
.comparison-cell-thin {
  border-left-color: #e67700;
}
.comparison-cell-bad {
  border-left-color: #c92a2a;
}
.comparison-cell-very-bad {
  border-left-color: #a61e1e;
}
@media (max-width: 960px) {
  .status-grid {
    grid-template-columns: 1fr;
  }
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
.advice-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}
.advice-category,
.advice-confidence,
.focus-item {
  display: inline-flex;
  align-items: center;
  min-height: 22px;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 0.8em;
  line-height: 1.3;
}
.advice-category {
  color: #ffffff;
  background-color: #0277bd;
}
.advice-confidence,
.focus-item {
  color: #01579b;
  background-color: rgba(1, 87, 155, 0.12);
  border: 1px solid rgba(1, 87, 155, 0.2);
}
.reason-factor-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 8px;
}
.reason-factor-chip {
  display: inline-grid;
  grid-template-columns: auto auto;
  align-items: center;
  min-height: 24px;
  max-width: 100%;
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid rgba(1, 87, 155, 0.22);
  background-color: rgba(255, 255, 255, 0.45);
  font-size: 0.78em;
  line-height: 1.3;
}
.reason-factor-label {
  font-weight: bold;
  margin-right: 5px;
}
.reason-factor-value {
  min-width: 0;
}
.engine-reference {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-bottom: 8px;
  padding: 5px 7px;
  border-radius: 4px;
  background-color: rgba(1, 87, 155, 0.08);
  border: 1px solid rgba(1, 87, 155, 0.16);
  font-size: 0.8em;
  line-height: 1.35;
}
.engine-reference-label {
  font-weight: bold;
}
.advice-text {
  font-size: 0.9em;
  line-height: 1.5;
  margin-bottom: 8px;
}
.advice-block {
  margin-top: 8px;
}
.advice-block-title {
  font-size: 0.8em;
  font-weight: bold;
  margin-bottom: 3px;
}
.advice-list {
  margin: 0;
  padding-left: 18px;
  font-size: 0.85em;
  line-height: 1.45;
}
.focus-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.caution-block {
  color: #8a4b00;
}
</style>
