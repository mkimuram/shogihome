import { Position, Record as ShogiRecord } from "tsshogi";
import { ThinkingGuideAnalyzer, ThinkingGuideFactor } from "@/renderer/helpers/thinking_guide";
import {
  CandidateGuidanceCategory,
  CandidateLine,
  CandidateVerificationStatus,
  ThinkingGuideEngineLine,
  ThinkingGuideTesujiLabel,
  normalizeCandidateLines,
} from "@/renderer/helpers/thinking_guide_candidates";

export type ThinkingGuideEvaluationCaseKind =
  | "攻めの手筋"
  | "受けの手筋"
  | "AI難解手"
  | "人間らしい悪手";

export type ThinkingGuideEvaluationAspect =
  | "safety"
  | "tesuji"
  | "explainability"
  | "score-tolerance";

export type ThinkingGuideExpectedCandidate = {
  moveUSI: string;
  category: CandidateGuidanceCategory;
  maxScoreDiff?: number;
};

export type ThinkingGuideEvaluationCase = {
  id: string;
  title: string;
  kind: ThinkingGuideEvaluationCaseKind;
  sfen: string;
  initialMultiPV: ThinkingGuideEngineLine[];
  expected: ThinkingGuideExpectedCandidate;
  aspects: ThinkingGuideEvaluationAspect[];
};

export type ThinkingGuideFactorLog = {
  factor: ThinkingGuideFactor;
  value: string;
  detail: string;
  comparisons: {
    id: string;
    label: string;
    self: string;
    opponent: string;
    evidence?: "engine" | "mateSearch" | "legalMoves" | "heuristic";
  }[];
};

export type ThinkingGuideCandidateEvaluationLog = {
  id: string;
  rank: number;
  moveUSI?: string;
  finalCategory: CandidateGuidanceCategory;
  expectedCategory?: CandidateGuidanceCategory;
  scoreDiff?: number;
  withinScoreTolerance?: boolean;
  reason: string;
  exclusionReasons: string[];
  engineEvidence: {
    sourceLabel?: string;
    multiPV?: number;
    score?: number;
    scoreMate?: number;
    depth?: number;
    nodes?: number;
    usiPV?: string[];
  };
  advisorEvidence: {
    scoreDiff?: number;
    mateDanger?: boolean;
    verificationStatus: CandidateVerificationStatus;
    exclusionReasons: string[];
  };
  teachingValue: {
    labels: ThinkingGuideTesujiLabel[];
  };
};

export type ThinkingGuideEvaluationLog = {
  caseId: string;
  title: string;
  kind: ThinkingGuideEvaluationCaseKind;
  sfen: string;
  aspects: ThinkingGuideEvaluationAspect[];
  expected: ThinkingGuideExpectedCandidate;
  initialMultiPV: {
    sourceLabel?: string;
    multiPV?: number;
    score?: number;
    scoreMate?: number;
    depth?: number;
    nodes?: number;
    usiPV?: string[];
  }[];
  finalClassification?: CandidateGuidanceCategory;
  expectedClassification: CandidateGuidanceCategory;
  candidates: ThinkingGuideCandidateEvaluationLog[];
  fourFactorAnalysis: ThinkingGuideFactorLog[];
  policy: {
    category: string;
    confidence: string;
    title: string;
    advice: string;
    reasonFactors: ThinkingGuideFactor[];
    engineReference?: string;
    reasons: string[];
    nextFocus: string[];
    cautions: string[];
  };
};

const sourceLabel = "P2固定評価";

export const thinkingGuideEvaluationCases: ThinkingGuideEvaluationCase[] = [
  {
    id: "attack-tesuji-pawn-push",
    title: "攻めの手筋: 角道を開けて攻めの形を作る",
    kind: "攻めの手筋",
    sfen: "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1",
    initialMultiPV: [
      engineLine({ multiPV: 1, score: 620, usiPV: ["7g7f", "3c3d"] }),
      engineLine({ multiPV: 2, score: 500, usiPV: ["2g2f", "8c8d"] }),
      engineLine({ multiPV: 3, score: -140, usiPV: ["1g1f", "8c8d"] }),
    ],
    expected: { moveUSI: "7g7f", category: "recommended", maxScoreDiff: 0 },
    aspects: ["safety", "tesuji", "score-tolerance", "explainability"],
  },
  {
    id: "defense-tesuji-early-escape",
    title: "受けの手筋: 王手を外して早逃げする",
    kind: "受けの手筋",
    sfen: "4k4/9/9/9/9/9/9/9/4K3r b RBG 1",
    initialMultiPV: [
      engineLine({ multiPV: 1, score: 280, usiPV: ["5i5h"] }),
      engineLine({ multiPV: 2, score: -380, usiPV: ["5i4h"] }),
    ],
    expected: { moveUSI: "5i5h", category: "recommended", maxScoreDiff: 0 },
    aspects: ["safety", "tesuji", "score-tolerance", "explainability"],
  },
  {
    id: "difficult-ai-second-choice",
    title: "AI難解手: 評価値は近いが注意扱いにする",
    kind: "AI難解手",
    sfen: "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1",
    initialMultiPV: [
      engineLine({ multiPV: 1, score: 1000, usiPV: ["7g7f", "3c3d"] }),
      engineLine({ multiPV: 2, score: 650, usiPV: ["2g2f", "8c8d"] }),
      engineLine({ multiPV: 3, score: 560, usiPV: ["6g6f", "3c3d"] }),
    ],
    expected: { moveUSI: "2g2f", category: "caution", maxScoreDiff: 600 },
    aspects: ["safety", "score-tolerance", "explainability"],
  },
  {
    id: "human-like-mate-blunder",
    title: "人間らしい悪手: 自玉の詰み筋へ入る手を分離する",
    kind: "人間らしい悪手",
    sfen: "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1",
    initialMultiPV: [
      engineLine({ multiPV: 1, scoreMate: 5, usiPV: ["2g2f", "8c8d"] }),
      engineLine({ multiPV: 2, score: 2000, usiPV: ["7g7f", "3c3d"] }),
      engineLine({ multiPV: 3, scoreMate: -3, usiPV: ["6g6f", "8c8d"] }),
    ],
    expected: { moveUSI: "6g6f", category: "mistake", maxScoreDiff: 2_000_000 },
    aspects: ["safety", "score-tolerance", "explainability"],
  },
];

export function evaluateThinkingGuideCase(
  evaluationCase: ThinkingGuideEvaluationCase,
): ThinkingGuideEvaluationLog {
  const position = new Position();
  position.resetBySFEN(evaluationCase.sfen);
  const candidates = normalizeCandidateLines(position, evaluationCase.initialMultiPV);
  const guide = new ThinkingGuideAnalyzer().analyze(new ShogiRecord(position), {
    engineLines: evaluationCase.initialMultiPV,
  });
  const expectedCandidate = candidates.find(
    (candidate) => candidate.moveUSI === evaluationCase.expected.moveUSI,
  );

  return {
    caseId: evaluationCase.id,
    title: evaluationCase.title,
    kind: evaluationCase.kind,
    sfen: position.sfen,
    aspects: evaluationCase.aspects,
    expected: evaluationCase.expected,
    initialMultiPV: evaluationCase.initialMultiPV.map(engineLineLog),
    finalClassification: expectedCandidate?.guidance.category,
    expectedClassification: evaluationCase.expected.category,
    candidates: candidates.map((candidate) => candidateLog(candidate, evaluationCase.expected)),
    fourFactorAnalysis: guide.items.map((item) => ({
      factor: item.factor,
      value: item.value,
      detail: item.detail,
      comparisons: item.comparisons.map((comparison) => ({
        id: comparison.id,
        label: comparison.label,
        self: comparison.self.text,
        opponent: comparison.opponent.text,
        evidence: comparison.evidence,
      })),
    })),
    policy: {
      category: guide.policy.category,
      confidence: guide.policy.confidence,
      title: guide.policy.title,
      advice: guide.policy.advice,
      reasonFactors: guide.policy.reasonFactors,
      engineReference: guide.policy.engineReference,
      reasons: guide.policy.reasons,
      nextFocus: guide.policy.nextFocus,
      cautions: guide.policy.cautions,
    },
  };
}

export function evaluateThinkingGuideCases(
  evaluationCases: ThinkingGuideEvaluationCase[] = thinkingGuideEvaluationCases,
): ThinkingGuideEvaluationLog[] {
  return evaluationCases.map(evaluateThinkingGuideCase);
}

export function thinkingGuideEvaluationLogsToJSONL(logs: ThinkingGuideEvaluationLog[]): string {
  return logs.map((log) => JSON.stringify(log)).join("\n");
}

function engineLine(
  line: Omit<ThinkingGuideEngineLine, "sourceLabel" | "position" | "depth">,
): ThinkingGuideEngineLine {
  return {
    sourceLabel,
    position: undefined,
    depth: 12,
    nodes: 120_000,
    ...line,
  };
}

function engineLineLog(line: ThinkingGuideEngineLine) {
  return {
    sourceLabel: line.sourceLabel,
    multiPV: line.multiPV,
    score: line.score,
    scoreMate: line.scoreMate,
    depth: line.depth,
    nodes: line.nodes,
    usiPV: line.usiPV,
  };
}

function candidateLog(
  candidate: CandidateLine,
  expected: ThinkingGuideExpectedCandidate,
): ThinkingGuideCandidateEvaluationLog {
  const isExpected = candidate.moveUSI === expected.moveUSI;
  const withinScoreTolerance =
    isExpected && expected.maxScoreDiff !== undefined
      ? (candidate.advisorEvidence.scoreDiff ?? Number.POSITIVE_INFINITY) <= expected.maxScoreDiff
      : undefined;
  return {
    id: candidate.id,
    rank: candidate.rank,
    moveUSI: candidate.moveUSI,
    finalCategory: candidate.guidance.category,
    expectedCategory: isExpected ? expected.category : undefined,
    scoreDiff: candidate.advisorEvidence.scoreDiff,
    withinScoreTolerance,
    reason: candidate.guidance.reason,
    exclusionReasons: candidate.advisorEvidence.exclusionReasons,
    engineEvidence: engineLineLog(candidate.engineEvidence),
    advisorEvidence: {
      scoreDiff: candidate.advisorEvidence.scoreDiff,
      mateDanger: candidate.advisorEvidence.mateDanger,
      verificationStatus: candidate.advisorEvidence.verificationStatus,
      exclusionReasons: candidate.advisorEvidence.exclusionReasons,
    },
    teachingValue: candidate.teachingValue,
  };
}
