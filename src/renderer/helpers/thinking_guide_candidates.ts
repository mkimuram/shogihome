import { t } from "@/common/i18n/index.js";
import {
  Color,
  ImmutablePosition,
  Move,
  PieceType,
  Square,
  formatMove,
  reverseColor,
} from "tsshogi";

export type ThinkingGuideEngineLine = {
  sourceLabel?: string;
  position?: string;
  multiPV?: number;
  depth?: number;
  selectiveDepth?: number;
  timeMs?: number;
  nodes?: number;
  hashfull?: number;
  nps?: number;
  score?: number;
  scoreMate?: number;
  noMate?: boolean;
  lowerBound?: boolean;
  upperBound?: boolean;
  pv?: Move[];
  usiPV?: string[];
};

export enum ThinkingGuideCandidateCategory {
  RECOMMENDED = "recommended",
  CAUTION = "caution",
}

export type ThinkingGuideCandidateLine = {
  rank: number;
  sourceLabel?: string;
  multiPV?: number;
  move: Move;
  moveUSI: string;
  moveText: string;
  category: ThinkingGuideCandidateCategory;
  score?: number;
  scoreMate?: number;
  scoreText: string;
  scoreDiff?: number;
  scoreDiffText?: string;
  depth?: number;
  selectiveDepth?: number;
  timeMs?: number;
  nodes?: number;
  hashfull?: number;
  nps?: number;
  reason: string;
  tesujiLabels: string[];
  pvPreview: string;
  verificationStatus: CandidateVerificationStatus;
  verificationSummary?: string;
};

export type ThinkingGuideTesujiLabel =
  | "pawn-tesuji"
  | "early-king-escape"
  | "escape-route"
  | "threat-neutralization";

export type CandidateGuidanceCategory = "recommended" | "caution" | "excluded" | "mistake";

export type CandidateExclusionReason =
  | "stale-position"
  | "empty-pv"
  | "illegal-move"
  | "missing-score"
  | "duplicate-first-move"
  | "large-score-drop"
  | "negative-mate"
  | "verified-score-drop"
  | "verified-mate-danger";

export type EngineEvidence = {
  sourceLabel?: string;
  sfen?: string;
  multiPV?: number;
  score?: number;
  scoreMate?: number;
  noMate?: boolean;
  lowerBound?: boolean;
  upperBound?: boolean;
  pv?: Move[];
  usiPV?: string[];
  depth?: number;
  selectiveDepth?: number;
  timeMs?: number;
  nodes?: number;
  hashfull?: number;
  nps?: number;
};

export type AdvisorEvidence = {
  scoreDiff?: number;
  mateDanger?: boolean;
  exclusionReasons: CandidateExclusionReason[];
  verificationStatus: CandidateVerificationStatus;
  verification?: CandidateVerificationResult;
};

export type CandidateVerificationStatus = "unverified" | "verified" | "partial" | "failed";

export type CandidateMateVerificationStatus =
  | "checkmate"
  | "no-mate"
  | "timeout"
  | "not-implemented"
  | "failed"
  | "skipped";

export type CandidateMateVerification = {
  status: CandidateMateVerificationStatus;
  ply?: number;
  pv?: Move[];
  error?: string;
};

export type CandidateVerificationResult = {
  sfen: string;
  moveUSI: string;
  status: CandidateVerificationStatus;
  postMoveSearch?: EngineEvidence;
  opponentMultiPV: EngineEvidence[];
  mateSearch?: CandidateMateVerification;
  errors: string[];
};

export type CandidateVerificationResultSet = {
  sfen: string;
  initialMultiPV: ThinkingGuideEngineLine[];
  candidates: CandidateVerificationResult[];
};

export type TeachingValue = {
  labels: ThinkingGuideTesujiLabel[];
};

export type Guidance = {
  category: CandidateGuidanceCategory;
  reason: string;
};

export type CandidateLine = {
  id: string;
  sfen: string;
  move?: Move;
  moveUSI?: string;
  rank: number;
  engineEvidence: EngineEvidence;
  advisorEvidence: AdvisorEvidence;
  teachingValue: TeachingValue;
  guidance: Guidance;
};

const recommendedScoreDiffThreshold = 250;
const cautionScoreDiffThreshold = 600;
const winningMateScoreBase = 1_000_000;
const losingMateScoreBase = -1_000_000;

export function normalizeCandidateLines(
  position: ImmutablePosition,
  lines: ThinkingGuideEngineLine[],
  verificationResultSet?: CandidateVerificationResultSet,
): CandidateLine[] {
  const verificationByMove = new Map(
    (verificationResultSet?.sfen === position.sfen ? verificationResultSet.candidates : []).map(
      (result) => [result.moveUSI, result],
    ),
  );
  const prepared = lines.map((line, index) => {
    const evidence = engineEvidence(line);
    const base = candidateBase(position, line, index, evidence);
    const move = candidateFirstMove(position, line);
    const exclusionReasons = candidateInputExclusionReasons(position, line, move);
    const effectiveScore =
      exclusionReasons.length === 0 ? candidateEffectiveScore(line) : undefined;
    if (exclusionReasons.length === 0 && effectiveScore === undefined) {
      exclusionReasons.push("missing-score");
    }
    return { base, line, move, effectiveScore, exclusionReasons };
  });

  const scorable = prepared.filter(
    (
      item,
    ): item is typeof item & {
      move: Move;
      effectiveScore: number;
    } =>
      item.exclusionReasons.length === 0 &&
      item.move !== undefined &&
      item.effectiveScore !== undefined,
  );
  const bestScore = scorable.length
    ? Math.max(...scorable.map((item) => item.effectiveScore))
    : undefined;
  const seenMoves = new Set<string>();

  return prepared
    .sort((a, b) => {
      const multiPVDiff =
        (a.line.multiPV || Number.MAX_SAFE_INTEGER) - (b.line.multiPV || Number.MAX_SAFE_INTEGER);
      if (multiPVDiff !== 0) {
        return multiPVDiff;
      }
      return (
        (b.effectiveScore ?? Number.NEGATIVE_INFINITY) -
        (a.effectiveScore ?? Number.NEGATIVE_INFINITY)
      );
    })
    .map((item, index) => {
      const exclusionReasons = [...item.exclusionReasons];
      let scoreDiff: number | undefined;
      if (item.move && item.effectiveScore !== undefined && bestScore !== undefined) {
        scoreDiff = Math.max(0, bestScore - item.effectiveScore);
        if (seenMoves.has(item.move.usi)) {
          exclusionReasons.push("duplicate-first-move");
        } else {
          seenMoves.add(item.move.usi);
        }
        if (item.line.scoreMate !== undefined && item.line.scoreMate < 0) {
          exclusionReasons.push("negative-mate");
        } else if (scoreDiff > cautionScoreDiffThreshold) {
          exclusionReasons.push("large-score-drop");
        }
      }
      const verification = item.move?.usi ? verificationByMove.get(item.move.usi) : undefined;
      const verifiedScoreDrop = verificationScoreDrop(item.line, verification);
      if (verifiedScoreDrop !== undefined && verifiedScoreDrop > cautionScoreDiffThreshold) {
        exclusionReasons.push("verified-score-drop");
      }
      if (verification?.mateSearch?.status === "checkmate") {
        exclusionReasons.push("verified-mate-danger");
      }
      const category = guidanceCategory(item.line, exclusionReasons, scoreDiff);
      const advisorEvidence = {
        scoreDiff,
        mateDanger:
          exclusionReasons.includes("negative-mate") ||
          exclusionReasons.includes("verified-mate-danger"),
        exclusionReasons,
        verificationStatus: verification?.status ?? "unverified",
        verification,
      };
      return {
        ...item.base,
        move: item.move,
        moveUSI: item.move?.usi,
        rank: index + 1,
        advisorEvidence,
        teachingValue: {
          labels:
            item.move && (category === "recommended" || category === "caution")
              ? tesujiLabels(position, item.move, advisorEvidence)
              : [],
        },
        guidance: {
          category,
          reason: candidateGuidanceReason(category, scoreDiff, item.line, exclusionReasons),
        },
      };
    });
}

export function normalizeThinkingGuideCandidates(
  position: ImmutablePosition,
  lines: ThinkingGuideEngineLine[],
  verificationResultSet?: CandidateVerificationResultSet,
): ThinkingGuideCandidateLine[] {
  return normalizeCandidateLines(position, lines, verificationResultSet)
    .filter(
      (candidate): candidate is CandidateLine & { move: Move; moveUSI: string } =>
        candidate.guidance.category === "recommended" || candidate.guidance.category === "caution",
    )
    .map((candidate, index) => {
      const category =
        candidate.guidance.category === "recommended"
          ? ThinkingGuideCandidateCategory.RECOMMENDED
          : ThinkingGuideCandidateCategory.CAUTION;
      const line = candidate.engineEvidence;
      const scoreDiff = candidate.advisorEvidence.scoreDiff;
      return {
        rank: index + 1,
        sourceLabel: line.sourceLabel,
        multiPV: line.multiPV,
        move: candidate.move,
        moveUSI: candidate.moveUSI,
        moveText: formatMove(position, candidate.move),
        category,
        score: line.score,
        scoreMate: line.scoreMate,
        scoreText: candidateScoreText(line),
        scoreDiff,
        scoreDiffText: scoreDiff !== undefined ? candidateScoreDiffText(scoreDiff) : undefined,
        depth: line.depth,
        selectiveDepth: line.selectiveDepth,
        timeMs: line.timeMs,
        nodes: line.nodes,
        hashfull: line.hashfull,
        nps: line.nps,
        reason: candidate.guidance.reason,
        tesujiLabels: candidate.teachingValue.labels.map(
          (label) => t.thinkingGuideTesujiLabels[label],
        ),
        pvPreview: candidatePVPreview(position, line),
        verificationStatus: candidate.advisorEvidence.verificationStatus,
        verificationSummary: candidateVerificationSummary(candidate.advisorEvidence.verification),
      };
    });
}

function candidateBase(
  position: ImmutablePosition,
  line: ThinkingGuideEngineLine,
  index: number,
  evidence: EngineEvidence,
): CandidateLine {
  return {
    id: `${position.sfen}:${line.multiPV ?? index + 1}:${line.usiPV?.[0] ?? line.pv?.[0]?.usi ?? "none"}`,
    sfen: position.sfen,
    rank: index + 1,
    engineEvidence: evidence,
    advisorEvidence: {
      exclusionReasons: [],
      verificationStatus: "unverified",
    },
    teachingValue: {
      labels: [],
    },
    guidance: {
      category: "excluded",
      reason: t.thinkingGuideCandidateReasons.caution,
    },
  };
}

function engineEvidence(line: ThinkingGuideEngineLine): EngineEvidence {
  return {
    sourceLabel: line.sourceLabel,
    sfen: line.position,
    multiPV: line.multiPV,
    score: line.score,
    scoreMate: line.scoreMate,
    noMate: line.noMate,
    lowerBound: line.lowerBound,
    upperBound: line.upperBound,
    pv: line.pv,
    usiPV: line.usiPV,
    depth: line.depth,
    selectiveDepth: line.selectiveDepth,
    timeMs: line.timeMs,
    nodes: line.nodes,
    hashfull: line.hashfull,
    nps: line.nps,
  };
}

function candidateInputExclusionReasons(
  position: ImmutablePosition,
  line: ThinkingGuideEngineLine,
  move: Move | undefined,
): CandidateExclusionReason[] {
  const reasons: CandidateExclusionReason[] = [];
  if (line.position && line.position !== position.sfen) {
    reasons.push("stale-position");
  }
  if (!line.pv?.length && !line.usiPV?.length) {
    reasons.push("empty-pv");
  }
  if (!move || !position.isValidMove(move)) {
    reasons.push("illegal-move");
  }
  return reasons;
}

function guidanceCategory(
  line: ThinkingGuideEngineLine,
  exclusionReasons: CandidateExclusionReason[],
  scoreDiff: number | undefined,
): CandidateGuidanceCategory {
  if (
    exclusionReasons.includes("negative-mate") ||
    exclusionReasons.includes("verified-mate-danger")
  ) {
    return "mistake";
  }
  if (exclusionReasons.length > 0 || scoreDiff === undefined) {
    return "excluded";
  }
  if (line.scoreMate !== undefined && line.scoreMate > 0) {
    return "recommended";
  }
  return scoreDiff <= recommendedScoreDiffThreshold ? "recommended" : "caution";
}

function candidateFirstMove(
  position: ImmutablePosition,
  line: ThinkingGuideEngineLine,
): Move | undefined {
  const move = line.pv?.[0];
  if (move) {
    return move;
  }
  const usi = line.usiPV?.[0];
  return usi ? position.createMoveByUSI(usi) || undefined : undefined;
}

function candidateEffectiveScore(line: ThinkingGuideEngineLine): number | undefined {
  if (line.scoreMate !== undefined) {
    return line.scoreMate > 0
      ? winningMateScoreBase - Math.abs(line.scoreMate)
      : losingMateScoreBase - Math.abs(line.scoreMate);
  }
  return line.score;
}

function candidateScoreText(line: EngineEvidence): string {
  if (line.scoreMate !== undefined) {
    return line.scoreMate > 0
      ? t.thinkingGuideCandidateMateScore(Math.abs(line.scoreMate))
      : t.thinkingGuideCandidateMatedScore(Math.abs(line.scoreMate));
  }
  if (line.noMate) {
    return t.noMate;
  }
  if (line.score !== undefined) {
    const bound = line.lowerBound ? "以上" : line.upperBound ? "以下" : "";
    return `${line.score}${bound}`;
  }
  return "-";
}

function candidateScoreDiffText(scoreDiff: number): string {
  if (scoreDiff === 0) {
    return t.thinkingGuideCandidateTopScore;
  }
  return t.thinkingGuideCandidateScoreDiffValue(scoreDiff);
}

function candidateGuidanceReason(
  category: CandidateGuidanceCategory,
  scoreDiff: number | undefined,
  line: ThinkingGuideEngineLine,
  exclusionReasons: CandidateExclusionReason[],
): string {
  if (exclusionReasons.includes("verified-mate-danger")) {
    return t.thinkingGuideCandidateReasons.verifiedMateDanger;
  }
  if (exclusionReasons.includes("verified-score-drop")) {
    return t.thinkingGuideCandidateReasons.verifiedScoreDrop;
  }
  if (line.scoreMate !== undefined && line.scoreMate > 0) {
    return t.thinkingGuideCandidateReasons.mate;
  }
  if (category === "recommended") {
    return scoreDiff === 0
      ? t.thinkingGuideCandidateReasons.best
      : t.thinkingGuideCandidateReasons.close;
  }
  return t.thinkingGuideCandidateReasons.caution;
}

function verificationScoreDrop(
  line: ThinkingGuideEngineLine,
  verification?: CandidateVerificationResult,
): number | undefined {
  const initialScore = candidateEffectiveScore(line);
  const postMoveScore = verification?.postMoveSearch
    ? candidateEffectiveScore(verification.postMoveSearch)
    : undefined;
  if (initialScore === undefined || postMoveScore === undefined) {
    return undefined;
  }
  return initialScore + postMoveScore;
}

function candidateVerificationSummary(
  verification?: CandidateVerificationResult,
): string | undefined {
  if (!verification || verification.status === "unverified") {
    return undefined;
  }
  if (verification.mateSearch?.status === "checkmate") {
    return t.thinkingGuideCandidateVerificationMated(verification.mateSearch.ply);
  }
  if (verification.postMoveSearch?.score !== undefined) {
    return t.thinkingGuideCandidateVerificationScore(verification.postMoveSearch.score);
  }
  if (verification.opponentMultiPV.length !== 0) {
    return t.thinkingGuideCandidateVerificationMultiPV(verification.opponentMultiPV.length);
  }
  return t.thinkingGuideCandidateVerificationStatuses[verification.status];
}

function tesujiLabels(
  position: ImmutablePosition,
  move: Move,
  advisorEvidence: AdvisorEvidence,
): ThinkingGuideTesujiLabel[] {
  if (!hasVerifiedTesujiEvidence(advisorEvidence)) {
    return [];
  }
  const labels: ThinkingGuideTesujiLabel[] = [];
  if (isPawnTesuji(position, move)) {
    labels.push("pawn-tesuji");
  }
  if (isEarlyKingEscape(position, move)) {
    labels.push("early-king-escape");
  }
  if (isEscapeRoute(position, move)) {
    labels.push("escape-route");
  }
  if (isThreatNeutralization(position, move)) {
    labels.push("threat-neutralization");
  }
  return labels;
}

function hasVerifiedTesujiEvidence(advisorEvidence: AdvisorEvidence): boolean {
  if (
    advisorEvidence.mateDanger ||
    advisorEvidence.exclusionReasons.includes("verified-score-drop") ||
    advisorEvidence.exclusionReasons.includes("verified-mate-danger")
  ) {
    return false;
  }
  const verification = advisorEvidence.verification;
  if (!verification || (verification.status !== "verified" && verification.status !== "partial")) {
    return false;
  }
  return (
    verification.postMoveSearch !== undefined ||
    verification.opponentMultiPV.length !== 0 ||
    verification.mateSearch !== undefined
  );
}

function isPawnTesuji(position: ImmutablePosition, move: Move): boolean {
  if (move.pieceType !== PieceType.PAWN) {
    return false;
  }
  const isDrop = move.from === PieceType.PAWN;
  const captures = move.capturedPieceType !== null;
  const advancesIntoOpponentPower = position.board.hasPower(move.to, reverseColor(move.color));
  return isDrop || captures || advancesIntoOpponentPower;
}

function isEarlyKingEscape(position: ImmutablePosition, move: Move): boolean {
  return move.pieceType === PieceType.KING && !position.board.isChecked(move.color);
}

function isEscapeRoute(position: ImmutablePosition, move: Move): boolean {
  if (move.pieceType === PieceType.KING && position.board.isChecked(move.color)) {
    return true;
  }
  const before = countSafeKingEscapes(position, move.color);
  const afterPosition = position.clone();
  if (!afterPosition.doMove(move)) {
    return false;
  }
  const after = countSafeKingEscapes(afterPosition, move.color);
  return after > before;
}

function isThreatNeutralization(position: ImmutablePosition, move: Move): boolean {
  if (move.capturedPieceType !== null && capturedPieceAttacksKingZone(position, move)) {
    return true;
  }
  const before = kingZoneOpponentPower(position, move.color);
  const afterPosition = position.clone();
  if (!afterPosition.doMove(move)) {
    return false;
  }
  const after = kingZoneOpponentPower(afterPosition, move.color);
  return after < before;
}

function capturedPieceAttacksKingZone(position: ImmutablePosition, move: Move): boolean {
  const captured = position.board.at(move.to);
  if (!captured || captured.color === move.color) {
    return false;
  }
  const king = position.board.findKing(move.color);
  if (!king) {
    return false;
  }
  return neighborsIncludingSelf(king).some((square) =>
    position.listAttackersByPiece(square, captured).some((attacker) => attacker.equals(move.to)),
  );
}

function countSafeKingEscapes(position: ImmutablePosition, color: Color): number {
  const king = position.board.findKing(color);
  if (!king) {
    return 0;
  }
  const workingPosition = position.clone();
  workingPosition.setColor(color);
  return adjacentSquares(king).filter((square) => {
    const move = workingPosition.createMove(king, square);
    return !!move && workingPosition.isValidMove(move);
  }).length;
}

function kingZoneOpponentPower(position: ImmutablePosition, color: Color): number {
  const king = position.board.findKing(color);
  if (!king) {
    return 0;
  }
  const opponent = reverseColor(color);
  return neighborsIncludingSelf(king).filter((square) => position.board.hasPower(square, opponent))
    .length;
}

function neighborsIncludingSelf(square: Square): Square[] {
  return [square, ...adjacentSquares(square)];
}

function adjacentSquares(square: Square): Square[] {
  const squares: Square[] = [];
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      if (dx === 0 && dy === 0) {
        continue;
      }
      const neighbor = square.neighbor(dx, dy);
      if (neighbor.valid) {
        squares.push(neighbor);
      }
    }
  }
  return squares;
}

function candidatePVPreview(position: ImmutablePosition, line: EngineEvidence): string {
  if (line.pv?.length) {
    const workingPosition = position.clone();
    let lastMove: Move | undefined;
    const preview: string[] = [];
    for (const move of line.pv.slice(0, 5)) {
      if (!workingPosition.isValidMove(move)) {
        break;
      }
      preview.push(formatMove(workingPosition, move, { lastMove }));
      if (!workingPosition.doMove(move)) {
        break;
      }
      lastMove = move;
    }
    return preview.join(" ");
  }
  if (!line.usiPV?.length) {
    return "";
  }
  const workingPosition = position.clone();
  let lastMove: Move | undefined;
  const preview: string[] = [];
  for (const usi of line.usiPV.slice(0, 5)) {
    const move = workingPosition.createMoveByUSI(usi);
    if (!move || !workingPosition.isValidMove(move)) {
      break;
    }
    preview.push(formatMove(workingPosition, move, { lastMove }));
    if (!workingPosition.doMove(move)) {
      break;
    }
    lastMove = move;
  }
  return preview.join(" ");
}
