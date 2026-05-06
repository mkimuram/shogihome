<template>
  <div class="full column root">
    <div class="full column main">
      <div class="phase-header">
        <span>{{ t.phase }}: {{ primaryGuide.phaseName }}</span>
        <label class="perspective-control">
          <span>{{ t.thinkingGuidePerspective }}</span>
          <select v-model="perspective">
            <option value="black">{{ t.thinkingGuidePerspectiveBlack }}</option>
            <option value="white">{{ t.thinkingGuidePerspectiveWhite }}</option>
            <option value="sideToMove">{{ t.thinkingGuidePerspectiveSideToMove }}</option>
          </select>
        </label>
      </div>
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
          <button class="thin" @click="onToggleThinkingGuideVerification">
            {{
              store.isThinkingGuideVerificationEnabled
                ? t.stopThinkingGuideVerification
                : t.startThinkingGuideVerification
            }}
          </button>
        </div>
      </div>

      <section v-for="guideView in guideViews" :key="guideView.id" class="guide-view">
        <div class="guide-view-title">{{ guideView.label }}</div>
        <div class="status-grid">
          <div
            v-for="item in guideView.guide.items"
            :key="item.factor"
            class="status-item"
            :class="[
              item.priorityClass,
              item.advantageClass,
              { selected: selected === selectedKey(guideView.id, item.factor) },
            ]"
            @click="toggleSelected(guideView.id, item.factor)"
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
              <div
                v-for="comparison in item.comparisons"
                :key="comparison.id"
                class="comparison-row"
              >
                <div
                  class="comparison-label"
                  :class="`comparison-cell-${comparisonResultStatus(comparison)}`"
                >
                  {{ comparison.label }}
                </div>
                <div class="comparison-side" :class="`comparison-cell-${comparison.self.status}`">
                  {{ comparison.self.text }}
                </div>
                <div
                  class="comparison-side"
                  :class="`comparison-cell-${comparison.opponent.status}`"
                >
                  {{ comparison.opponent.text }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="guideView.selectedItem" class="detail-section">
          <div class="detail-title">{{ t.reasonForJudgment(guideView.selectedItem.label) }}</div>
          <div class="detail-text">{{ guideView.selectedItem.detail }}</div>
        </div>

        <div class="advice-section">
          <div class="advice-title">{{ t.overallStrategy }}</div>
          <div class="advice-meta">
            <span class="advice-category">
              {{ t.thinkingGuideAdviceCategories[guideView.guide.advice.category] }}
            </span>
            <span class="advice-confidence">
              {{ t.thinkingGuideAdviceConfidence[guideView.guide.advice.confidence] }}
            </span>
          </div>
          <div v-if="guideView.policyReasonItems.length !== 0" class="reason-factor-list">
            <span
              v-for="item in guideView.policyReasonItems"
              :key="item.factor"
              class="reason-factor-chip"
              :class="item.advantageClass"
            >
              <span class="reason-factor-label">{{ item.label }}</span>
              <span class="reason-factor-value">{{ item.value }}</span>
            </span>
          </div>
          <div v-if="guideView.guide.policy.engineReference" class="engine-reference">
            <span class="engine-reference-label">参考読み筋</span>
            <span>{{ guideView.guide.policy.engineReference }}</span>
          </div>
          <div class="advice-text">{{ guideView.guide.advice.summary }}</div>
          <div class="advice-block">
            <div class="advice-block-title">{{ t.thinkingGuideAdviceReasons }}</div>
            <ul class="advice-list">
              <li v-for="reason in guideView.guide.advice.reasons" :key="reason">{{ reason }}</li>
            </ul>
          </div>
          <div class="advice-block">
            <div class="advice-block-title">{{ t.thinkingGuideAdviceNextFocus }}</div>
            <div class="focus-list">
              <span
                v-for="focus in guideView.guide.advice.nextFocus"
                :key="focus"
                class="focus-item"
              >
                {{ focus }}
              </span>
            </div>
          </div>
          <div
            v-if="guideView.guide.advice.cautions.length !== 0"
            class="advice-block caution-block"
          >
            <div class="advice-block-title">{{ t.thinkingGuideAdviceCautions }}</div>
            <ul class="advice-list">
              <li v-for="caution in guideView.guide.advice.cautions" :key="caution">
                {{ caution }}
              </li>
            </ul>
          </div>
        </div>
      </section>

      <div v-if="candidateLines.length !== 0" class="candidate-section advice-section">
        <div class="advice-block-title">{{ t.thinkingGuideCandidateComparison }}</div>
        <div class="candidate-list">
          <div
            v-for="candidate in candidateLines"
            :key="candidate.moveUSI"
            class="candidate-row"
            :class="`candidate-${candidate.category}`"
          >
            <div class="candidate-rank">{{ candidate.rank }}</div>
            <div class="candidate-main">
              <div class="candidate-head">
                <span class="candidate-move">{{ candidate.moveText }}</span>
                <span class="candidate-category">
                  {{ t.thinkingGuideCandidateCategories[candidate.category] }}
                </span>
              </div>
              <div class="candidate-reason">{{ candidate.reason }}</div>
              <div v-if="candidate.tesujiLabels.length !== 0" class="candidate-tesuji">
                <span class="candidate-meta-label">{{ t.thinkingGuideCandidateTesuji }}</span>
                <span
                  v-for="label in candidate.tesujiLabels"
                  :key="label"
                  class="candidate-tesuji-chip"
                >
                  {{ label }}
                </span>
              </div>
              <div v-if="candidate.pvPreview" class="candidate-pv">
                <span class="candidate-meta-label">{{ t.thinkingGuideCandidatePV }}</span>
                <span>{{ candidate.pvPreview }}</span>
              </div>
              <div v-if="candidate.verificationSummary" class="candidate-verification">
                <span class="candidate-meta-label">
                  {{ t.thinkingGuideCandidateVerification }}
                </span>
                <span>{{ candidate.verificationSummary }}</span>
              </div>
            </div>
            <div class="candidate-meta">
              <span>{{ candidate.scoreText }}</span>
              <span v-if="candidate.scoreDiffText">
                {{ t.thinkingGuideCandidateScoreDiff }}: {{ candidate.scoreDiffText }}
              </span>
              <span v-if="candidate.depth !== undefined">
                {{ t.depth }}: {{ candidate.depth
                }}{{ candidate.selectiveDepth !== undefined ? `/${candidate.selectiveDepth}` : "" }}
              </span>
              <span>
                {{ t.thinkingGuideCandidateVerificationStatuses[candidate.verificationStatus] }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from "@/common/i18n";
import {
  normalizeThinkingGuideCandidates,
  ThinkingGuideAnalyzer,
  ThinkingGuideFactor,
} from "@/renderer/helpers/thinking_guide.js";
import type {
  ThinkingGuideCandidateLine,
  ThinkingGuideComparison,
  ThinkingGuideContext,
  ThinkingGuideData,
  ThinkingGuideEngineLine,
  ThinkingGuideItem,
  ThinkingGuidePerspective,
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
import { computed, ref, watch } from "vue";
import { Color } from "tsshogi";

const store = useStore();
const analyzer = new ThinkingGuideAnalyzer();
const perspective = ref<ThinkingGuidePerspective>("sideToMove");
const selected = ref<string | null>(null);
const guideContext = computed<ThinkingGuideContext>(() => {
  return {
    engineLines: [...monitorEngineLines.value, ...recordEngineLines.value],
  };
});
const primaryGuide = computed(() => analyzer.analyze(store.record, guideContext.value));
const blackGuide = computed(() =>
  analyzer.analyze(store.record, { ...guideContext.value, perspectiveColor: Color.BLACK }),
);
const whiteGuide = computed(() =>
  analyzer.analyze(store.record, { ...guideContext.value, perspectiveColor: Color.WHITE }),
);
const candidateLines = computed<ThinkingGuideCandidateLine[]>(() =>
  normalizeThinkingGuideCandidates(
    store.record.position,
    [...monitorEngineLines.value, ...recordEngineLines.value],
    recordCustomData.value?.thinkingGuideVerification,
  ),
);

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
      .filter((info) => info.position === sfen)
      .map((info) => monitorInfoToEngineLine(monitor.name, info, monitor.hashfull, monitor.nps)),
  );
});

const recordEngineLines = computed<ThinkingGuideEngineLine[]>(() => {
  if (!recordCustomData.value) {
    return [];
  }
  const data = recordCustomData.value;
  return [
    mateSearchInfoToEngineLine("思考ガイド詰み探索", data.thinkingGuideMateSearchInfo),
    searchInfoToEngineLine("棋譜内の検討情報", data.researchInfo),
    searchInfoToEngineLine("棋譜内の検討情報2", data.researchInfo2),
    searchInfoToEngineLine("棋譜内の検討情報3", data.researchInfo3),
    searchInfoToEngineLine("棋譜内の検討情報4", data.researchInfo4),
    searchInfoToEngineLine("棋譜内の対局情報", data.playerSearchInfo),
  ].filter((line): line is ThinkingGuideEngineLine => !!line);
});

const recordCustomData = computed(
  () => store.record.current.customData as RecordCustomData | undefined,
);

const guideViews = computed(() => {
  const view =
    perspective.value === "sideToMove"
      ? sideToMoveGuideView()
      : {
          id: perspective.value,
          label:
            perspective.value === "black"
              ? t.thinkingGuidePerspectiveBlack
              : t.thinkingGuidePerspectiveWhite,
          guide: perspective.value === "black" ? blackGuide.value : whiteGuide.value,
        };
  return [
    {
      ...view,
      selectedItem: selectedItem(view.id, view.guide),
      policyReasonItems: policyReasonItems(view.guide),
    },
  ];
});

watch(
  () => [
    store.isThinkingGuideVerificationEnabled,
    store.isThinkingGuideVerificationRunning,
    store.record.position.sfen,
    candidateLines.value.length,
  ],
  () => {
    if (
      store.isThinkingGuideVerificationEnabled &&
      !store.isThinkingGuideVerificationRunning &&
      candidateLines.value.length !== 0
    ) {
      store.startThinkingGuideVerification([
        ...monitorEngineLines.value,
        ...recordEngineLines.value,
      ]);
    }
  },
  { immediate: true },
);

function monitorInfoToEngineLine(
  sourceLabel: string,
  info: USIInfo,
  hashfull?: number,
  nps?: number,
): ThinkingGuideEngineLine {
  return {
    sourceLabel,
    position: info.position,
    multiPV: info.multiPV,
    depth: info.depth,
    selectiveDepth: info.selectiveDepth,
    timeMs: info.timeMs,
    nodes: info.nodes,
    hashfull,
    nps,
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

function onToggleThinkingGuideVerification() {
  if (store.isThinkingGuideVerificationEnabled) {
    store.stopThinkingGuideVerification();
  } else {
    store.startThinkingGuideVerification([...monitorEngineLines.value, ...recordEngineLines.value]);
  }
}

function sideToMoveGuideView(): { id: string; label: string; guide: ThinkingGuideData } {
  if (store.record.position.color === Color.BLACK) {
    return {
      id: "sideToMove:black",
      label: `${t.thinkingGuidePerspectiveSideToMove} (${t.thinkingGuidePerspectiveBlack})`,
      guide: blackGuide.value,
    };
  }
  return {
    id: "sideToMove:white",
    label: `${t.thinkingGuidePerspectiveSideToMove} (${t.thinkingGuidePerspectiveWhite})`,
    guide: whiteGuide.value,
  };
}

function selectedKey(id: string, factor: ThinkingGuideFactor): string {
  return `${id}:${factor}`;
}

function toggleSelected(id: string, factor: ThinkingGuideFactor): void {
  const key = selectedKey(id, factor);
  selected.value = selected.value === key ? null : key;
}

function selectedItem(id: string, guide: ThinkingGuideData): ThinkingGuideItem | undefined {
  if (selected.value === null) {
    return undefined;
  }
  return guide.items.find((item) => selected.value === selectedKey(id, item.factor));
}

function policyReasonItems(guide: ThinkingGuideData): ThinkingGuideItem[] {
  return guide.policy.reasonFactors
    .map((factor) => guide.items.find((item) => item.factor === factor))
    .filter((item): item is ThinkingGuideItem => item !== undefined);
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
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
.perspective-control {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.78em;
  font-weight: normal;
}
.perspective-control select {
  min-width: 7em;
}
.guide-view {
  margin-bottom: 16px;
}
.guide-view-title {
  margin-bottom: 8px;
  font-weight: bold;
  color: var(--main-color);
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
.candidate-section {
  margin-bottom: 8px;
}
.candidate-list {
  display: grid;
  gap: 6px;
}
.candidate-row {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) minmax(82px, auto);
  gap: 7px;
  align-items: start;
  padding: 7px;
  border-radius: 4px;
  border: 1px solid rgba(1, 87, 155, 0.18);
  background-color: rgba(255, 255, 255, 0.42);
  font-size: 0.8em;
}
.candidate-recommended {
  box-shadow: inset 4px 0 0 #2f9e44;
}
.candidate-caution {
  box-shadow: inset 4px 0 0 #e67700;
}
.candidate-rank {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  color: #ffffff;
  background-color: #0277bd;
  border-radius: 4px;
  font-weight: bold;
}
.candidate-main {
  min-width: 0;
}
.candidate-head {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: center;
  margin-bottom: 3px;
}
.candidate-move {
  font-weight: bold;
  font-size: 1.08em;
}
.candidate-category {
  padding: 1px 6px;
  border-radius: 4px;
  background-color: rgba(1, 87, 155, 0.12);
  border: 1px solid rgba(1, 87, 155, 0.18);
}
.candidate-reason,
.candidate-tesuji,
.candidate-pv,
.candidate-verification {
  line-height: 1.35;
}
.candidate-tesuji {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  margin-top: 4px;
}
.candidate-tesuji-chip {
  display: inline-flex;
  align-items: center;
  min-height: 20px;
  padding: 1px 6px;
  border-radius: 4px;
  color: #075985;
  background-color: rgba(8, 145, 178, 0.13);
  border: 1px solid rgba(8, 145, 178, 0.26);
  line-height: 1.25;
}
.candidate-pv,
.candidate-verification {
  margin-top: 3px;
  color: rgba(1, 87, 155, 0.86);
}
.candidate-meta-label {
  font-weight: bold;
  margin-right: 4px;
}
.candidate-meta {
  display: grid;
  gap: 3px;
  justify-items: end;
  white-space: nowrap;
  line-height: 1.35;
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
