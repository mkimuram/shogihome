import { t } from "@/common/i18n/index.js";
import {
  Color,
  ImmutablePosition,
  ImmutableRecord,
  Move,
  PieceType,
  Square,
  formatMove,
  handPieceTypes,
  reverseColor,
  unpromotedPieceType,
} from "tsshogi";
import type { ThinkingGuideEngineLine } from "@/renderer/helpers/thinking_guide_candidates";

export * from "@/renderer/helpers/thinking_guide_candidates";

export enum ThinkingGuidePhase {
  OPENING = "opening",
  MIDDLEGAME = "middlegame",
  ENDGAME = "endgame",
}

export enum ThinkingGuideFactor {
  MATERIAL = "material",
  ACTIVITY = "activity",
  SAFETY = "safety",
  SPEED = "speed",
}

export enum ThinkingGuideAdvantage {
  VERY_GOOD = "very-good",
  GOOD = "good",
  EVEN = "even",
  BAD = "bad",
  VERY_BAD = "very-bad",
}

export enum ThinkingGuideAdviceCategory {
  FORCE = "force",
  SLOW = "slow",
  DEFEND = "defend",
  PREPARE = "prepare",
  COUNTER = "counter",
  AVOID_RACE = "avoid-race",
}

export enum ThinkingGuideAdviceConfidence {
  CONFIRMED = "confirmed",
  LIKELY = "likely",
  TENTATIVE = "tentative",
}

export type ThinkingGuidePerspective = "black" | "white" | "sideToMove";

export type ThinkingGuideSideStatus =
  | "very-good"
  | "good"
  | "neutral"
  | "thin"
  | "bad"
  | "very-bad"
  | "unknown";

export type ThinkingGuideSideEvaluation = {
  text: string;
  status: ThinkingGuideSideStatus;
};

export type ThinkingGuideComparison = {
  id: string;
  label: string;
  self: ThinkingGuideSideEvaluation;
  opponent: ThinkingGuideSideEvaluation;
  evidence?: "engine" | "mateSearch" | "legalMoves" | "heuristic";
};

export type ThinkingGuideItem = {
  factor: ThinkingGuideFactor;
  label: string;
  priority: number;
  priorityClass: string;
  advantageClass: string;
  value: string;
  detail: string;
  comparisons: ThinkingGuideComparison[];
};

export type ThinkingGuideAdvice = {
  category: ThinkingGuideAdviceCategory;
  confidence: ThinkingGuideAdviceConfidence;
  summary: string;
  reasons: string[];
  nextFocus: string[];
  cautions: string[];
};

export type ThinkingGuidePolicy = {
  category: ThinkingGuideAdviceCategory;
  confidence: ThinkingGuideAdviceConfidence;
  title: string;
  reasonFactors: ThinkingGuideFactor[];
  engineReference?: string;
  advice: string;
  reasons: string[];
  nextFocus: string[];
  cautions: string[];
};

export type ThinkingGuideData = {
  phase: ThinkingGuidePhase;
  phaseName: string;
  phaseScores: Record<ThinkingGuidePhase, number>;
  items: ThinkingGuideItem[];
  policy: ThinkingGuidePolicy;
  advice: ThinkingGuideAdvice;
};

export type ThinkingGuideContext = {
  engineLines?: ThinkingGuideEngineLine[];
  perspectiveColor?: Color;
};

type FactorAnalysis = {
  score: number;
  evidence: string;
  comparisons: ThinkingGuideComparison[];
  raw?: {
    material?: MaterialInfo;
    activity?: { own: ActivityInfo; enemy: ActivityInfo };
    safety?: { own: CastleInfo; enemy: CastleInfo };
    speed?: SpeedInfo;
  };
};
type FactorAnalyses = Record<ThinkingGuideFactor, FactorAnalysis>;
type MaterialInfo = {
  score: number;
  handAttackTargets: number;
  handDefenseTargets: number;
  handThirdTargets: number;
  handPieceCount: number;
};
type SafetySignalLevel = "high" | "medium" | "low" | "unknown";
type EscapeSignalLevel = "wide" | "normal" | "narrow" | "unknown";
type DistanceSignalLevel = "far" | "normal" | "near" | "unknown";
type DangerSignalLevel = "confirmed" | "likely" | "low" | "unknown";
type CastleInfo = {
  name?: string;
  defenderCount: number;
  horseCount: number;
  escapeCount: number;
  enemyPressure: number;
  depth: number;
  networkEdges: number;
  battlefieldDistance: number;
  thicknessCount: number;
  castleSolidity: SafetySignalLevel;
  kingEscape: EscapeSignalLevel;
  kingDistance: DistanceSignalLevel;
  defensiveThickness: SafetySignalLevel;
  immediateDanger: DangerSignalLevel;
};
type ActivityInfo = {
  attack: number;
  defense: number;
  third: number;
  attackPieceCount: number;
  promotedCount: number;
  opponentKingPressure: number;
  handDropAttackTargets: number;
  handDropDefenseTargets: number;
  handDropThirdTargets: number;
  handDropAttackMajorTargets: number;
  handDropAttackPieces: string[];
  handDropAttackMajorPieces: string[];
  handDropDefensePieces: string[];
  usefulDropSquares: number;
  idlePieces: string[];
  idleKnights: string[];
  rookLine?: string;
  bishopLine?: string;
  kingLineWeaknesses: string[];
  majorLineAttackTargets: number;
  majorLineAttackPieces: string[];
};
type SpeedInfo = {
  ownChecked: boolean;
  opponentChecked: boolean;
  ownCheckCandidates: number;
  opponentCheckCandidates: number;
  ownMateInOneCandidates: number;
  opponentMateInOneCandidates: number;
  ownThreatmateCandidates: number;
  opponentThreatmateCandidates: number;
  ownForcedThreatmateCandidates: number;
  opponentForcedThreatmateCandidates: number;
  ownEscapeCount: number;
  opponentEscapeCount: number;
  ownKingPressure: number;
  opponentKingPressure: number;
  forcingCheckCandidates: number;
  ownDropCheckCandidates: number;
  opponentDropCheckCandidates: number;
  ownDropThreatmateCandidates: number;
  opponentDropThreatmateCandidates: number;
  engine?: EngineSpeedInfo;
};
type EngineSpeedInfo = {
  sourceLabel?: string;
  depth?: number;
  score?: number;
  scoreMate?: number;
  noMate?: boolean;
  lowerBound?: boolean;
  upperBound?: boolean;
  firstMoveText?: string;
  firstMoveGivesCheck?: boolean;
};
type AttackDefenseBalance = "attack-heavy" | "defense-heavy" | "balanced" | "thin";
type AttackContinuity = "strong" | "normal" | "thin" | "none" | "unknown";
type AdviceSignals = {
  phase: ThinkingGuidePhase;
  phaseScores: Record<ThinkingGuidePhase, number>;
  phaseBlendText: string;
  material: number;
  activity: number;
  safety: number;
  speed: number;
  materialInfo?: MaterialInfo;
  activityInfo?: ActivityInfo;
  ownSafety?: CastleInfo;
  enemySafety?: CastleInfo;
  speedInfo?: SpeedInfo;
  ownImmediateDanger: boolean;
  ownThin: boolean;
  ownSolid: boolean;
  ownThick: boolean;
  enemyThin: boolean;
  hasIdlePieces: boolean;
  attackIsThin: boolean;
  usefulHands: number;
  isSittingKing: boolean;
  kingRookProximity: boolean;
  kingOpenLineCount: number;
  attackDefenseBalance: AttackDefenseBalance;
  attackContinuity: AttackContinuity;
};

const pieceValues: Record<PieceType, number> = {
  [PieceType.PAWN]: 90,
  [PieceType.LANCE]: 315,
  [PieceType.KNIGHT]: 405,
  [PieceType.SILVER]: 495,
  [PieceType.GOLD]: 540,
  [PieceType.BISHOP]: 855,
  [PieceType.ROOK]: 990,
  [PieceType.KING]: 0,
  [PieceType.PROM_PAWN]: 540,
  [PieceType.PROM_LANCE]: 540,
  [PieceType.PROM_KNIGHT]: 540,
  [PieceType.PROM_SILVER]: 540,
  [PieceType.HORSE]: 945,
  [PieceType.DRAGON]: 1395,
};

const phasePriorities: Record<ThinkingGuidePhase, ThinkingGuideFactor[]> = {
  [ThinkingGuidePhase.OPENING]: [
    ThinkingGuideFactor.SAFETY,
    ThinkingGuideFactor.ACTIVITY,
    ThinkingGuideFactor.SPEED,
    ThinkingGuideFactor.MATERIAL,
  ],
  [ThinkingGuidePhase.MIDDLEGAME]: [
    ThinkingGuideFactor.MATERIAL,
    ThinkingGuideFactor.ACTIVITY,
    ThinkingGuideFactor.SAFETY,
    ThinkingGuideFactor.SPEED,
  ],
  [ThinkingGuidePhase.ENDGAME]: [
    ThinkingGuideFactor.SPEED,
    ThinkingGuideFactor.SAFETY,
    ThinkingGuideFactor.ACTIVITY,
    ThinkingGuideFactor.MATERIAL,
  ],
};

const MAX_THREATMATE_CANDIDATE_MOVES = 18;
const MAX_FORCED_THREATMATE_CANDIDATE_MOVES = 18;
const BOARD_SQUARES = Array.from({ length: 81 }, (_, index) => {
  const file = Math.floor(index / 9) + 1;
  const rank = (index % 9) + 1;
  return new Square(file, rank);
});

export class ThinkingGuideAnalyzer {
  private legalMoveCache = new Map<string, Move[]>();
  private mateInOneCache = new Map<string, boolean>();

  analyze(record: ImmutableRecord, context: ThinkingGuideContext = {}): ThinkingGuideData {
    this.legalMoveCache.clear();
    this.mateInOneCache.clear();
    const position = record.position;
    const color = context.perspectiveColor ?? position.color;
    const phaseScores = this.detectPhaseScores(record);
    const phase = this.phaseFromScores(phaseScores);
    const analyses = this.analyzeFactors(position, color, context);
    const priorityMap = this.buildPriorityMap(phase);
    const items = [
      ThinkingGuideFactor.MATERIAL,
      ThinkingGuideFactor.SPEED,
      ThinkingGuideFactor.ACTIVITY,
      ThinkingGuideFactor.SAFETY,
    ].map((factor) => this.buildItem(factor, analyses[factor], priorityMap[factor]));
    const policy = this.withEngineReference(
      this.generatePolicy(position, color, phase, phaseScores, analyses),
      analyses[ThinkingGuideFactor.SPEED].raw?.speed?.engine,
    );
    return {
      phase,
      phaseName: phaseName(phase),
      phaseScores,
      items,
      policy,
      advice: this.policyToAdvice(policy),
    };
  }

  private detectPhase(record: ImmutableRecord): ThinkingGuidePhase {
    return this.phaseFromScores(this.detectPhaseScores(record));
  }

  private detectPhaseScores(record: ImmutableRecord): Record<ThinkingGuidePhase, number> {
    const position = record.position;
    const ply = record.current.ply;
    const handCount =
      this.countHandPieces(position, Color.BLACK) + this.countHandPieces(position, Color.WHITE);
    const kingPressure =
      this.kingPressure(position, Color.BLACK) + this.kingPressure(position, Color.WHITE);
    const checkCandidateCount =
      this.countLegalCheckCandidates(position, Color.BLACK) +
      this.countLegalCheckCandidates(position, Color.WHITE);
    const collisionCount = this.countBattlefieldSquares(position);
    const promotedCount = position.board.listNonEmptySquares().filter((square) => {
      const piece = position.board.at(square);
      return (
        piece?.type === PieceType.PROM_PAWN ||
        piece?.type === PieceType.PROM_LANCE ||
        piece?.type === PieceType.PROM_KNIGHT ||
        piece?.type === PieceType.PROM_SILVER ||
        piece?.type === PieceType.HORSE ||
        piece?.type === PieceType.DRAGON
      );
    }).length;

    const opening = Math.max(
      0,
      100 -
        Math.max(0, ply - 1) * 2 -
        handCount * 7 -
        promotedCount * 20 -
        collisionCount * 12 -
        kingPressure * 10 -
        checkCandidateCount * 8,
    );
    const middlegame =
      Math.min(55, ply * 2) +
      Math.min(30, handCount * 8) +
      promotedCount * 15 +
      collisionCount * 45 +
      Math.min(25, kingPressure * 5);
    const endgame =
      Math.max(0, ply - 45) * 2 +
      promotedCount * 18 +
      Math.max(0, handCount - 6) * 8 +
      kingPressure * 15 +
      checkCandidateCount * 18;

    return {
      [ThinkingGuidePhase.OPENING]: opening,
      [ThinkingGuidePhase.MIDDLEGAME]: middlegame,
      [ThinkingGuidePhase.ENDGAME]: endgame,
    };
  }

  private phaseFromScores(scores: Record<ThinkingGuidePhase, number>): ThinkingGuidePhase {
    return (Object.entries(scores) as Array<[ThinkingGuidePhase, number]>).sort(
      ([, a], [, b]) => b - a,
    )[0][0];
  }

  private analyzeFactors(
    position: ImmutablePosition,
    color: Color,
    context: ThinkingGuideContext,
  ): FactorAnalyses {
    const opponent = reverseColor(color);
    return {
      [ThinkingGuideFactor.MATERIAL]: this.analyzeMaterial(position, color, opponent),
      [ThinkingGuideFactor.ACTIVITY]: this.analyzeActivity(position, color, opponent),
      [ThinkingGuideFactor.SAFETY]: this.analyzeKingSafety(position, color, opponent),
      [ThinkingGuideFactor.SPEED]: this.analyzeSpeed(position, color, opponent, context),
    };
  }

  private analyzeMaterial(
    position: ImmutablePosition,
    color: Color,
    opponent: Color,
  ): FactorAnalysis {
    const score = this.materialScore(position, color, opponent);
    const handDrops = this.handDropInfo(position, color, opponent);
    return {
      score,
      evidence: this.buildEvidence([
        this.materialTradeText(position, color, opponent),
        this.materialHandFlexibilityText(position, color, handDrops),
      ]),
      comparisons: this.materialComparisons(position, color, opponent),
      raw: {
        material: {
          score,
          handAttackTargets: handDrops.attackTargets,
          handDefenseTargets: handDrops.defenseTargets,
          handThirdTargets: handDrops.thirdTargets,
          handPieceCount: this.countHandPieces(position, color),
        },
      },
    };
  }

  private analyzeActivity(
    position: ImmutablePosition,
    color: Color,
    opponent: Color,
  ): FactorAnalysis {
    const own = this.activityInfo(position, color, opponent);
    const enemy = this.activityInfo(position, opponent, color);
    const score = this.activityScoreFromInfo(own) - this.activityScoreFromInfo(enemy);
    return {
      score,
      evidence: this.buildEvidence(this.activityEvidence(own)),
      comparisons: this.activityComparisons(own, enemy),
      raw: { activity: { own, enemy } },
    };
  }

  private analyzeKingSafety(
    position: ImmutablePosition,
    color: Color,
    opponent: Color,
  ): FactorAnalysis {
    const own = this.castleInfo(position, color);
    const enemy = this.castleInfo(position, opponent);
    const score = this.kingSafetyScoreFromInfo(own) - this.kingSafetyScoreFromInfo(enemy);
    return {
      score,
      evidence: this.buildEvidence(this.safetyEvidence(own, enemy)),
      comparisons: this.safetyComparisons(own, enemy),
      raw: { safety: { own, enemy } },
    };
  }

  private analyzeSpeed(
    position: ImmutablePosition,
    color: Color,
    opponent: Color,
    context: ThinkingGuideContext,
  ): FactorAnalysis {
    const info = this.speedInfo(position, color, opponent, context);
    const score = this.speedScore(info);
    return {
      score,
      evidence: this.buildEvidence(this.speedEvidence(info)),
      comparisons: this.speedComparisons(info),
      raw: { speed: info },
    };
  }

  private generatePolicy(
    position: ImmutablePosition,
    color: Color,
    phase: ThinkingGuidePhase,
    phaseScores: Record<ThinkingGuidePhase, number>,
    analyses: FactorAnalyses,
  ): ThinkingGuidePolicy {
    const signals = this.buildAdviceSignals(position, color, phase, phaseScores, analyses);
    const {
      material,
      activity,
      safety,
      speed,
      activityInfo,
      speedInfo,
      ownImmediateDanger,
      ownThin,
      ownSolid,
      ownThick,
      enemyThin,
      hasIdlePieces,
      attackIsThin,
      usefulHands,
      attackDefenseBalance,
      attackContinuity,
    } = signals;
    const hasAttackContinuity = attackContinuity === "strong" || attackContinuity === "normal";
    const lacksAttackContinuity = attackContinuity === "none" || attackContinuity === "thin";
    const attackIsOverweighted = attackDefenseBalance === "attack-heavy";
    const defenseIsOverweighted = attackDefenseBalance === "defense-heavy";

    if (speedInfo?.engine?.scoreMate !== undefined && speedInfo.engine.scoreMate < 0) {
      return this.policy(
        ThinkingGuideAdviceCategory.DEFEND,
        ThinkingGuideAdviceConfidence.CONFIRMED,
        "自玉に詰みが見えているため、攻め合いではなく受けの確認が最優先です。",
        [`${Math.abs(speedInfo.engine.scoreMate)}手詰みがUSI解析で示されています。`],
        ["自玉への王手", "合駒", "逃げ道", "詰めろ逃れ"],
        ["駒得や攻め駒の働きより、詰みを消せるかを先に確認します。"],
      );
    }
    if (speedInfo?.ownChecked) {
      return this.policy(
        ThinkingGuideAdviceCategory.DEFEND,
        ThinkingGuideAdviceConfidence.CONFIRMED,
        "現在王手がかかっているため、まず王手を解消します。",
        ["王手中の局面では、合法に受ける手以外は選べません。"],
        ["自玉周辺", "王手の駒", "取る・逃げる・合駒の候補"],
        ["攻めの継続や駒得は、王手を受けた後に評価します。"],
      );
    }
    if ((speedInfo?.opponentMateInOneCandidates || 0) > 0) {
      return this.policy(
        ThinkingGuideAdviceCategory.DEFEND,
        ThinkingGuideAdviceConfidence.CONFIRMED,
        "自玉に一手詰み候補があるため、受けを最優先にします。",
        [`相手の一手詰み候補が${speedInfo?.opponentMateInOneCandidates}手あります。`],
        ["自玉3x3", "相手の持ち駒", "逃げ道", "詰みを消す受け"],
        ["駒を取る手や攻め合いは、詰みを消している場合だけ候補にします。"],
      );
    }
    if ((speedInfo?.opponentForcedThreatmateCandidates || 0) > 0) {
      return this.policy(
        ThinkingGuideAdviceCategory.DEFEND,
        ThinkingGuideAdviceConfidence.LIKELY,
        "自玉に一手必至候補があるため、速度勝負を避けて受けを確認します。",
        [`相手の一手必至候補が${speedInfo?.opponentForcedThreatmateCandidates}手あります。`],
        ["自玉への詰めろ", "攻防手", "相手の打ち込み場所"],
        ["必至候補は軽量判定の範囲なので、実戦では読みで確認します。"],
      );
    }

    if (speedInfo?.engine?.scoreMate !== undefined && speedInfo.engine.scoreMate > 0) {
      return this.policy(
        ThinkingGuideAdviceCategory.FORCE,
        ThinkingGuideAdviceConfidence.CONFIRMED,
        "相手玉に詰みが見えているため、駒損を気にしすぎず寄せを優先します。",
        [`${speedInfo.engine.scoreMate}手詰みがUSI解析で示されています。`],
        ["相手玉への王手", "詰み筋", "持ち駒の使い所"],
        ["読み筋を外すと攻めが切れるため、王手の継続を確認します。"],
      );
    }
    if ((speedInfo?.ownMateInOneCandidates || 0) > 0) {
      return this.policy(
        ThinkingGuideAdviceCategory.FORCE,
        ThinkingGuideAdviceConfidence.CONFIRMED,
        "相手玉に一手詰み候補があるため、寄せを最優先に確認します。",
        [`一手詰み候補が${speedInfo?.ownMateInOneCandidates}手あります。`],
        ["相手玉3x3", "王手候補", "持ち駒の打ち場所"],
        ["詰み候補が複数ある場合も、王手放置にならない手を選びます。"],
      );
    }
    if ((speedInfo?.ownForcedThreatmateCandidates || 0) > 0) {
      return this.policy(
        ThinkingGuideAdviceCategory.FORCE,
        ThinkingGuideAdviceConfidence.LIKELY,
        "相手玉に一手必至候補があるため、速度を優先して寄せます。",
        [`一手必至候補が${speedInfo?.ownForcedThreatmateCandidates}手あります。`],
        ["相手の応手", "一手詰みが残る形", "攻め駒の連携"],
        ["必至候補は浅い確認なので、相手の受けを一通り確認します。"],
        [ThinkingGuideFactor.SPEED, ThinkingGuideFactor.ACTIVITY, ThinkingGuideFactor.SAFETY],
      );
    }

    if (
      material <= -150 &&
      (safety >= 80 || ownSolid || ownThick) &&
      (activity >= 120 || speed >= 120 || enemyThin || hasAttackContinuity || attackIsOverweighted)
    ) {
      return this.policy(
        ThinkingGuideAdviceCategory.COUNTER,
        ThinkingGuideAdviceConfidence.LIKELY,
        hasAttackContinuity
          ? "駒損をしているため、堅さと攻めの継続性を使って反撃を狙います。"
          : attackIsOverweighted
            ? "駒損をしているため、堅さと攻め駒の働きを使って反撃を狙います。"
            : "駒損をしているため、堅さと相手玉の薄さを使って反撃を狙います。",
        [
          `駒の損得は${material}点で遅れています。`,
          ownSolid
            ? "自玉は守備の連結があり、即時の危険は低めです。"
            : `玉の堅さは${safety}点で、攻め合いの保険があります。`,
          hasAttackContinuity
            ? "攻め駒や持ち駒の候補があり、反撃が一手で終わりにくい形です。"
            : attackIsOverweighted
              ? "攻め側へ駒の働きが寄っており、受け一辺倒にしない価値があります。"
              : "相手玉の薄さや速度を使って、反撃の根拠を作れます。",
        ],
        ["相手玉の薄い場所", "持ち駒投入", "攻め駒の連携", "相手の遊び駒"],
        ["反撃が一手だけで切れる場合は、先に攻め駒を増やします。"],
        [
          ThinkingGuideFactor.MATERIAL,
          ThinkingGuideFactor.SAFETY,
          ThinkingGuideFactor.ACTIVITY,
          ThinkingGuideFactor.SPEED,
        ],
      );
    }

    if ((speedInfo?.opponentThreatmateCandidates || 0) > 0 || speed <= -450) {
      return this.policy(
        ThinkingGuideAdviceCategory.DEFEND,
        ThinkingGuideAdviceConfidence.LIKELY,
        "自玉の速度負けが見えるため、攻める前に受けを確認したい局面です。",
        [
          (speedInfo?.opponentThreatmateCandidates || 0) > 0
            ? `相手の詰めろ候補が${speedInfo?.opponentThreatmateCandidates}手あります。`
            : `速度評価が${speed}点で手番側から見て大きく悪い状態です。`,
        ],
        ["自玉への詰めろ", "相手の王手候補", "逃げ道", "攻防手"],
        ["詰めろ候補は一手詰みベースの推定なので、断定せず確認します。"],
      );
    }
    if (
      (speedInfo?.ownThreatmateCandidates || 0) > 0 ||
      speed >= 450 ||
      (material < 150 && speed >= 120 && hasAttackContinuity && (enemyThin || attackIsOverweighted))
    ) {
      return this.policy(
        ThinkingGuideAdviceCategory.FORCE,
        ThinkingGuideAdviceConfidence.LIKELY,
        "相手玉へ迫れる材料と継続性があるため、攻めを切らさない方針です。",
        [
          (speedInfo?.ownThreatmateCandidates || 0) > 0
            ? `詰めろ候補が${speedInfo?.ownThreatmateCandidates}手あります。`
            : speed >= 450
              ? `速度評価が${speed}点で手番側に大きく傾いています。`
              : `速度評価は${speed}点ですが、攻めの継続性と相手玉の薄さが方針を押し上げています。`,
          hasAttackContinuity
            ? "攻め駒や持ち駒の追加候補があり、次の攻めを作りやすい形です。"
            : "速度差を活かして、相手に受けを強要します。",
        ],
        ["相手玉周辺", "詰めろ候補", "攻め駒の援軍", "持ち駒の打ち場所"],
        ["王手候補の数だけで速度優勢とは断定せず、攻めが続くかを確認します。"],
        [ThinkingGuideFactor.SPEED, ThinkingGuideFactor.ACTIVITY, ThinkingGuideFactor.SAFETY],
      );
    }

    if (material >= 150 && (safety <= -150 || speed <= -150 || ownImmediateDanger || ownThin)) {
      return this.policy(
        ThinkingGuideAdviceCategory.AVOID_RACE,
        ThinkingGuideAdviceConfidence.LIKELY,
        "駒得はありますが、自玉の危険があるため速度勝負を避けます。",
        [
          `駒の損得は${material}点リードしています。`,
          ownImmediateDanger
            ? "自玉には王手・利き集中・逃げ道不足のいずれかが見えます。"
            : ownThin
              ? "自玉は薄いか、戦場に近い形です。"
              : safety <= -150
                ? `玉の堅さは${safety}点で不安があります。`
                : `速度は${speed}点で遅れています。`,
        ],
        ["自玉の打ち込み筋", "相手の持ち駒", "攻防手", "安全な交換"],
        ["駒得だけで攻め合うと、相手の手番で寄せられる可能性があります。"],
      );
    }
    if (
      material >= 150 &&
      speed < 450 &&
      (hasIdlePieces || ((lacksAttackContinuity || defenseIsOverweighted) && activity < 120))
    ) {
      return this.policy(
        ThinkingGuideAdviceCategory.PREPARE,
        ThinkingGuideAdviceConfidence.LIKELY,
        "駒得はありますが、攻めの継続性を作ってから優位を活かします。",
        [
          `駒の損得は${material}点リードしています。`,
          hasIdlePieces
            ? `遊び駒の候補が${activityInfo?.idlePieces.slice(0, 2).join("・")}に見えます。`
            : lacksAttackContinuity
              ? "攻め駒や持ち駒の次弾が少なく、今すぐ決めに行く根拠は薄めです。"
              : "駒の働きが守備側へ寄っており、攻めへ転用する準備が必要です。",
        ],
        ["遊び駒", "飛角のライン", "持ち駒の打ち場所", "安全な交換"],
        ["駒得をすぐ攻めに使えない場合は、局面を急がせすぎないようにします。"],
        [ThinkingGuideFactor.MATERIAL, ThinkingGuideFactor.ACTIVITY, ThinkingGuideFactor.SPEED],
      );
    }
    if (material >= 150 && safety >= -120 && speed >= -120) {
      return this.policy(
        ThinkingGuideAdviceCategory.SLOW,
        ThinkingGuideAdviceConfidence.LIKELY,
        defenseIsOverweighted || lacksAttackContinuity
          ? "駒得はありますが、攻め急がず守備の厚みと交換で差を保つ方針です。"
          : "駒得を活かして、無理に急がず局面を安定させる方針です。",
        [
          `駒の損得は${material}点リードし、自玉の即時危険は大きくありません。`,
          defenseIsOverweighted
            ? "駒の働きは守備側に寄っており、相手の攻めを切らしてから駒得を残しやすい形です。"
            : lacksAttackContinuity
              ? "攻めの継続性はまだ強くないため、無理な寄せより安全な交換が合います。"
              : usefulHands !== 0
                ? `持ち駒は攻めや受けに使える候補が${usefulHands}か所あります。`
                : ownThick
                  ? "自玉は厚みがあり、相手の侵入を遠くで止めやすい形です。"
                  : "安全な交換で戦力差を残す方針です。",
        ],
        ["安全な駒交換", "受けに使える持ち駒", "相手の攻め駒", "遊び駒の活用"],
        ["終盤速度や詰めろが見えた場合は、駒得より速度判断を優先します。"],
        [
          ThinkingGuideFactor.MATERIAL,
          ThinkingGuideFactor.SAFETY,
          ThinkingGuideFactor.ACTIVITY,
          ThinkingGuideFactor.SPEED,
        ],
      );
    }
    if (material <= -150 && (attackIsThin || lacksAttackContinuity)) {
      return this.policy(
        ThinkingGuideAdviceCategory.PREPARE,
        ThinkingGuideAdviceConfidence.LIKELY,
        "駒損で攻めも細いため、すぐに決めに行かず攻め駒を増やします。",
        [
          `駒の損得は${material}点で遅れています。`,
          lacksAttackContinuity
            ? "攻めの継続性が弱く、単発の王手や打ち込みでは切れやすい状態です。"
            : "攻め駒や持ち駒の打ち込み候補がまだ少ない状態です。",
        ],
        ["攻め駒の援軍", "飛角のライン", "相手の攻めを遅らせる手", "持ち駒"],
        ["無理な王手だけでは攻めが切れやすいため、継続性を確認します。"],
        [ThinkingGuideFactor.MATERIAL, ThinkingGuideFactor.ACTIVITY, ThinkingGuideFactor.SPEED],
      );
    }
    if (
      (signals.isSittingKing || signals.kingRookProximity || signals.kingOpenLineCount >= 1) &&
      (phase !== ThinkingGuidePhase.OPENING ||
        signals.phaseScores[ThinkingGuidePhase.MIDDLEGAME] >= 50 ||
        signals.phaseScores[ThinkingGuidePhase.ENDGAME] >= 40 ||
        safety < -120)
    ) {
      const dangerReason = signals.isSittingKing
        ? "自玉が居玉に近く、戦いが始まる前に安全度を上げたい形です。"
        : signals.kingRookProximity
          ? "玉と飛車が近く、王手飛車や同時攻撃の筋を警戒したい形です。"
          : "玉のラインやこびんに相手の利きが見えます。";
      return this.policy(
        ThinkingGuideAdviceCategory.PREPARE,
        ThinkingGuideAdviceConfidence.LIKELY,
        "自玉の危険形を先に整理してから、攻めや駒得を活かします。",
        [dangerReason, `現在の進行度は${signals.phaseBlendText}です。`],
        ["玉の移動先", "玉飛接近", "こびん", "飛角のライン"],
        ["具体的な詰みや詰めろがある場合は、補強より受けを優先します。"],
      );
    }
    if (phase === ThinkingGuidePhase.OPENING || activity <= -150 || hasIdlePieces) {
      return this.policy(
        ThinkingGuideAdviceCategory.PREPARE,
        ThinkingGuideAdviceConfidence.TENTATIVE,
        "まだ整える価値が高い局面です。囲いと攻め駒の働きを優先します。",
        [
          phase === ThinkingGuidePhase.OPENING
            ? "序盤は玉の堅さと駒の働きが優先されます。"
            : hasIdlePieces
              ? `遊び駒の候補が${activityInfo?.idlePieces.slice(0, 2).join("・")}に見えます。`
              : `駒の働きが${activity}点で遅れています。`,
        ],
        ["玉の囲い", "飛角のライン", "銀桂の進出", "遊び駒"],
        ["終盤の詰みや詰めろが絡む場合は、整える余裕はありません。"],
      );
    }
    if (phase === ThinkingGuidePhase.ENDGAME && speed > 120) {
      return this.policy(
        ThinkingGuideAdviceCategory.FORCE,
        ThinkingGuideAdviceConfidence.TENTATIVE,
        "終盤で速度が重要なため、寄せの候補を優先して確認します。",
        [`速度評価は${speed}点で手番側に傾いています。`],
        ["王手候補", "詰めろ候補", "相手玉の逃げ道", "持ち駒"],
        ["詰み探索で確認できていない場合は、寄せを断定しません。"],
      );
    }
    return this.policy(
      ThinkingGuideAdviceCategory.PREPARE,
      ThinkingGuideAdviceConfidence.TENTATIVE,
      "決定的な速度差はまだ見えないため、最も弱い要素を補って方針を作ります。",
      [`現在は${phaseName(phase)}で、フェーズに応じた優先要素を確認します。`],
      ["4要素の不利なカード", "次に働かせる駒", "自玉周辺の隙"],
      ["評価値や王手候補だけで方針を決めず、盤面上の根拠を合わせて確認します。"],
    );
  }

  private buildAdviceSignals(
    position: ImmutablePosition,
    color: Color,
    phase: ThinkingGuidePhase,
    phaseScores: Record<ThinkingGuidePhase, number>,
    analyses: FactorAnalyses,
  ): AdviceSignals {
    const material = analyses[ThinkingGuideFactor.MATERIAL].score;
    const activity = analyses[ThinkingGuideFactor.ACTIVITY].score;
    const safety = analyses[ThinkingGuideFactor.SAFETY].score;
    const speed = analyses[ThinkingGuideFactor.SPEED].score;
    const materialInfo = analyses[ThinkingGuideFactor.MATERIAL].raw?.material;
    const activityInfo = analyses[ThinkingGuideFactor.ACTIVITY].raw?.activity?.own;
    const ownSafety = analyses[ThinkingGuideFactor.SAFETY].raw?.safety?.own;
    const enemySafety = analyses[ThinkingGuideFactor.SAFETY].raw?.safety?.enemy;
    const speedInfo = analyses[ThinkingGuideFactor.SPEED].raw?.speed;
    const ownImmediateDanger =
      ownSafety?.immediateDanger === "confirmed" || ownSafety?.immediateDanger === "likely";
    const ownThin =
      (ownSafety?.castleSolidity === "low" && (ownSafety.enemyPressure > 0 || speed < 0)) ||
      (ownSafety?.kingEscape === "narrow" && ownSafety.enemyPressure > 0) ||
      ownSafety?.kingDistance === "near";
    const ownSolid =
      ownSafety?.castleSolidity === "high" &&
      ownSafety?.immediateDanger !== "confirmed" &&
      ownSafety?.immediateDanger !== "likely";
    const ownThick =
      ownSafety?.defensiveThickness === "high" &&
      ownSafety?.kingDistance !== "near" &&
      ownSafety?.immediateDanger !== "confirmed";
    const enemyThin =
      enemySafety?.castleSolidity === "low" ||
      enemySafety?.kingEscape === "narrow" ||
      enemySafety?.immediateDanger === "likely";
    const hasIdlePieces = (activityInfo?.idlePieces.length || 0) >= 2;
    const attackIsThin =
      (activityInfo?.attackPieceCount || 0) <= 1 && (activityInfo?.handDropAttackTargets || 0) <= 1;
    const usefulHands =
      (materialInfo?.handAttackTargets || 0) + (materialInfo?.handDefenseTargets || 0);
    return {
      phase,
      phaseScores,
      phaseBlendText: this.phaseBlendText(phaseScores),
      material,
      activity,
      safety,
      speed,
      materialInfo,
      activityInfo,
      ownSafety,
      enemySafety,
      speedInfo,
      ownImmediateDanger,
      ownThin,
      ownSolid,
      ownThick,
      enemyThin,
      hasIdlePieces,
      attackIsThin,
      usefulHands,
      isSittingKing: this.isSittingKing(position, color),
      kingRookProximity: this.kingRookProximity(position, color),
      kingOpenLineCount: this.kingLineWeaknessTexts(position, color).length,
      attackDefenseBalance: this.attackDefenseBalance(activityInfo),
      attackContinuity: this.attackContinuity(activityInfo, speedInfo),
    };
  }

  private policy(
    category: ThinkingGuideAdviceCategory,
    confidence: ThinkingGuideAdviceConfidence,
    summary: string,
    reasons: string[],
    nextFocus: string[],
    cautions: string[],
    reasonFactors: ThinkingGuideFactor[] = this.defaultPolicyFactors(category),
  ): ThinkingGuidePolicy {
    return {
      category,
      confidence,
      title: t.thinkingGuideAdviceCategories[category],
      reasonFactors,
      advice: summary,
      reasons: reasons.slice(0, 3),
      nextFocus: nextFocus.slice(0, 4),
      cautions: cautions.slice(0, 2),
    };
  }

  private policyToAdvice(policy: ThinkingGuidePolicy): ThinkingGuideAdvice {
    return {
      category: policy.category,
      confidence: policy.confidence,
      summary: policy.advice,
      reasons: policy.reasons,
      nextFocus: policy.nextFocus,
      cautions: policy.cautions,
    };
  }

  private withEngineReference(
    policy: ThinkingGuidePolicy,
    engine?: EngineSpeedInfo,
  ): ThinkingGuidePolicy {
    const engineReference = this.engineReferenceText(engine);
    return engineReference ? { ...policy, engineReference } : policy;
  }

  private engineReferenceText(engine?: EngineSpeedInfo): string | undefined {
    if (!engine) {
      return undefined;
    }
    const source = engine.sourceLabel || "USI解析";
    const parts: string[] = [];
    if (engine.depth !== undefined) {
      parts.push(`深さ${engine.depth}`);
    }
    if (engine.scoreMate !== undefined) {
      parts.push(
        engine.scoreMate > 0
          ? `${engine.scoreMate}手詰み`
          : `${Math.abs(engine.scoreMate)}手詰まされ`,
      );
    } else if (engine.noMate) {
      parts.push("詰みなし");
    } else if (engine.score !== undefined) {
      const bound = engine.lowerBound ? "以上" : engine.upperBound ? "以下" : "";
      parts.push(`評価値${engine.score}${bound}`);
    }
    if (engine.firstMoveText) {
      parts.push(`読み筋初手 ${engine.firstMoveText}`);
    }
    if (parts.length === 0) {
      return undefined;
    }
    return `${source}: ${parts.join(" / ")}`;
  }

  private materialScore(position: ImmutablePosition, color: Color, opponent: Color): number {
    return this.totalMaterial(position, color) - this.totalMaterial(position, opponent);
  }

  private totalMaterial(position: ImmutablePosition, color: Color): number {
    let score = 0;
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (piece?.color === color) {
        score += pieceValues[piece.type];
      }
    }
    for (const pieceType of handPieceTypes) {
      score += position.hand(color).count(pieceType) * pieceValues[pieceType];
    }
    return score;
  }

  private materialTradeText(
    position: ImmutablePosition,
    color: Color,
    opponent: Color,
  ): string | undefined {
    const ownCounts = this.materialCounts(position, color);
    const opponentCounts = this.materialCounts(position, opponent);
    const ahead: string[] = [];
    const behind: string[] = [];
    for (const pieceType of this.materialPieceTypes()) {
      const rawDiff = (ownCounts.get(pieceType) || 0) - (opponentCounts.get(pieceType) || 0);
      const diff = this.materialDisplayDiff(rawDiff);
      if (diff > 0) {
        ahead.push(this.pieceCountText(pieceType, diff));
      } else if (diff < 0) {
        behind.push(this.pieceCountText(pieceType, -diff));
      }
    }
    if (ahead.length === 0 && behind.length === 0) {
      return "駒割りは枚数上ほぼ同じです。";
    }
    if (ahead.length !== 0 && behind.length !== 0) {
      return `手番側は${ahead.join("・")}、相手側は${behind.join("・")}を持つ交換です。`;
    }
    if (ahead.length !== 0) {
      return `手番側は${ahead.join("・")}分リードしています。`;
    }
    return `手番側は${behind.join("・")}分遅れています。`;
  }

  private materialHandFlexibilityText(
    position: ImmutablePosition,
    color: Color,
    handDrops: ReturnType<ThinkingGuideAnalyzer["handDropInfo"]>,
  ): string | undefined {
    if (this.countHandPieces(position, color) === 0) {
      return undefined;
    }
    const usefulTargets = handDrops.attackTargets + handDrops.defenseTargets;
    if (usefulTargets === 0) {
      return "持ち駒はありますが、相手玉周辺や自玉周辺ですぐ使える場所は限られます。";
    }
    return `持ち駒は相手玉周辺${handDrops.attackTargets}か所、自玉周辺${handDrops.defenseTargets}か所で使える余地があります。`;
  }

  private materialComparisons(
    position: ImmutablePosition,
    color: Color,
    opponent: Color,
  ): ThinkingGuideComparison[] {
    return [
      {
        id: "trade",
        label: "駒割",
        ...this.materialDiffComparison(
          this.materialCounts(position, color),
          this.materialCounts(position, opponent),
          this.materialPieceTypes(),
          "trade",
        ),
        evidence: "heuristic",
      },
      {
        id: "hand",
        label: "持ち駒",
        ...this.materialDiffComparison(
          this.handMaterialCounts(position, color),
          this.handMaterialCounts(position, opponent),
          handPieceTypes,
          "hand",
        ),
        evidence: "heuristic",
      },
      {
        id: "promoted",
        label: "成り駒",
        ...this.materialDiffComparison(
          this.promotedMaterialCounts(position, color),
          this.promotedMaterialCounts(position, opponent),
          [
            PieceType.DRAGON,
            PieceType.HORSE,
            PieceType.PROM_PAWN,
            PieceType.PROM_LANCE,
            PieceType.PROM_KNIGHT,
            PieceType.PROM_SILVER,
          ],
          "promoted",
        ),
        evidence: "heuristic",
      },
    ];
  }

  private materialDiffComparison(
    ownCounts: Map<PieceType, number>,
    opponentCounts: Map<PieceType, number>,
    pieceTypes: PieceType[],
    textMode: "trade" | "hand" | "promoted",
  ): Pick<ThinkingGuideComparison, "self" | "opponent"> {
    const ownAhead: string[] = [];
    const ownBehind: string[] = [];
    let score = 0;
    for (const pieceType of pieceTypes) {
      const rawDiff = (ownCounts.get(pieceType) || 0) - (opponentCounts.get(pieceType) || 0);
      const displayDiff = textMode === "trade" ? this.materialDisplayDiff(rawDiff) : rawDiff;
      if (displayDiff > 0) {
        ownAhead.push(this.pieceCountTextForComparison(pieceType, displayDiff, textMode));
      } else if (displayDiff < 0) {
        ownBehind.push(this.pieceCountTextForComparison(pieceType, -displayDiff, textMode));
      }
      score += rawDiff * pieceValues[pieceType];
    }
    if (textMode !== "trade") {
      return {
        self: {
          text: this.exclusiveMaterialSideText(ownAhead),
          status: statusFromScore(score),
        },
        opponent: {
          text: this.exclusiveMaterialSideText(ownBehind),
          status: statusFromScore(-score),
        },
      };
    }
    return {
      self: {
        text: this.materialSideText(ownAhead, ownBehind),
        status: statusFromScore(score),
      },
      opponent: {
        text: this.materialSideText(ownBehind, ownAhead),
        status: statusFromScore(-score),
      },
    };
  }

  private pieceCountTextForComparison(
    pieceType: PieceType,
    count: number,
    textMode: "trade" | "hand" | "promoted",
  ): string {
    if (textMode === "trade") {
      return this.pieceCountText(pieceType, count);
    }
    const prefix = textMode === "hand" ? "持ち" : "";
    const suffix = count === 1 ? "" : `${count}枚`;
    return `${prefix}${displayPieceName(pieceType)}${suffix}`;
  }

  private materialSideText(ahead: string[], behind: string[]): string {
    if (ahead.length === 0 && behind.length === 0) {
      return "差は小さい";
    }
    if (ahead.length !== 0 && behind.length !== 0) {
      return `${ahead.join("・")}と${behind.join("・")}の交換`;
    }
    if (ahead.length !== 0) {
      return `${ahead.join("・")}得`;
    }
    return `${behind.join("・")}損`;
  }

  private exclusiveMaterialSideText(ahead: string[]): string {
    if (ahead.length === 0) {
      return "-";
    }
    return ahead.join("・");
  }

  private materialCounts(position: ImmutablePosition, color: Color): Map<PieceType, number> {
    const counts = new Map<PieceType, number>();
    const add = (pieceType: PieceType) => counts.set(pieceType, (counts.get(pieceType) || 0) + 1);
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (piece?.color === color && piece.type !== PieceType.KING) {
        add(piece.type);
      }
    }
    for (const pieceType of handPieceTypes) {
      const count = position.hand(color).count(pieceType);
      for (let i = 0; i < count; i++) {
        add(pieceType);
      }
    }
    return counts;
  }

  private handMaterialCounts(position: ImmutablePosition, color: Color): Map<PieceType, number> {
    const counts = new Map<PieceType, number>();
    for (const pieceType of handPieceTypes) {
      const count = position.hand(color).count(pieceType);
      if (count !== 0) {
        counts.set(pieceType, count);
      }
    }
    return counts;
  }

  private promotedMaterialCounts(
    position: ImmutablePosition,
    color: Color,
  ): Map<PieceType, number> {
    const counts = new Map<PieceType, number>();
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (piece?.color === color && this.isPromoted(piece.type)) {
        counts.set(piece.type, (counts.get(piece.type) || 0) + 1);
      }
    }
    return counts;
  }

  private materialDisplayDiff(diff: number): number {
    if (diff === 0) {
      return 0;
    }
    const abs = Math.abs(diff);
    const displayAbs = abs % 2 === 0 ? abs / 2 : abs;
    return diff > 0 ? displayAbs : -displayAbs;
  }

  private materialPieceTypes(): PieceType[] {
    return [
      PieceType.ROOK,
      PieceType.BISHOP,
      PieceType.GOLD,
      PieceType.SILVER,
      PieceType.KNIGHT,
      PieceType.LANCE,
      PieceType.PAWN,
    ];
  }

  private pieceCountText(pieceType: PieceType, count: number): string {
    return `${displayPieceName(pieceType)}${count}枚`;
  }

  private activityScoreFromInfo(info: ActivityInfo): number {
    return info.attack + info.defense + info.third;
  }

  private activityComparisons(own: ActivityInfo, enemy: ActivityInfo): ThinkingGuideComparison[] {
    return [
      {
        id: "attack",
        label: "攻め",
        self: this.activityAttackEvaluation(own),
        opponent: this.activityAttackEvaluation(enemy),
        evidence: "heuristic",
      },
      {
        id: "defense",
        label: "守り",
        self: this.activityDefenseEvaluation(own),
        opponent: this.activityDefenseEvaluation(enemy),
        evidence: "heuristic",
      },
      {
        id: "idle",
        label: "遊び駒",
        self: this.activityIdleEvaluation(own),
        opponent: this.activityIdleEvaluation(enemy),
        evidence: "heuristic",
      },
      {
        id: "line",
        label: "ライン",
        self: this.activityLineEvaluation(own),
        opponent: this.activityLineEvaluation(enemy),
        evidence: "heuristic",
      },
      {
        id: "drop",
        label: "打ち込み",
        self: this.activityDropEvaluation(own),
        opponent: this.activityDropEvaluation(enemy),
        evidence: "legalMoves",
      },
    ];
  }

  private activityAttackEvaluation(info: ActivityInfo): ThinkingGuideSideEvaluation {
    return {
      text: `攻め${info.attack}点、相手玉周辺の利き${info.opponentKingPressure}か所`,
      status:
        info.attack >= 260
          ? "very-good"
          : info.attack >= 150
            ? "good"
            : info.attack >= 80
              ? "neutral"
              : info.attack >= 40
                ? "thin"
                : "bad",
    };
  }

  private activityDefenseEvaluation(info: ActivityInfo): ThinkingGuideSideEvaluation {
    return {
      text: `守り${info.defense}点、受けの打ち込み余地${info.handDropDefenseTargets}か所`,
      status:
        info.defense >= 220
          ? "very-good"
          : info.defense >= 110
            ? "good"
            : info.defense >= 50
              ? "neutral"
              : "bad",
    };
  }

  private activityIdleEvaluation(info: ActivityInfo): ThinkingGuideSideEvaluation {
    const issues = [
      ...info.idlePieces,
      info.rookLine?.includes("自分の駒で止まっています") ? "飛車道" : undefined,
      info.bishopLine?.includes("自分の駒で止まり気味") ? "角筋" : undefined,
    ].filter((item): item is string => !!item);
    return {
      text: issues.length === 0 ? "目立つ遊び駒は少ない" : `${issues.join("・")}が重い`,
      status: issues.length === 0 ? "good" : issues.length === 1 ? "bad" : "very-bad",
    };
  }

  private activityLineEvaluation(info: ActivityInfo): ThinkingGuideSideEvaluation {
    if (info.kingLineWeaknesses.length !== 0) {
      return {
        text: info.kingLineWeaknesses.join("・"),
        status: info.kingLineWeaknesses.length >= 2 ? "very-bad" : "bad",
      };
    }
    if (info.majorLineAttackTargets !== 0) {
      return {
        text: `${info.majorLineAttackPieces.join("・")}のラインが相手玉周辺へ通っています`,
        status: info.majorLineAttackTargets >= 2 ? "very-good" : "good",
      };
    }
    const lines = [info.rookLine, info.bishopLine].filter((item): item is string => !!item);
    const blocked = lines.filter((line) => line.includes("止ま")).length;
    const active = lines.filter((line) => line.includes("通って") || line.includes("当た")).length;
    return {
      text: lines.length === 0 ? "目立つラインの隙は少ない" : lines.join(" "),
      status: blocked >= 2 ? "very-bad" : blocked === 1 ? "bad" : active !== 0 ? "good" : "neutral",
    };
  }

  private activityDropEvaluation(info: ActivityInfo): ThinkingGuideSideEvaluation {
    if (info.handDropAttackMajorTargets === 0) {
      return { text: "-", status: "neutral" };
    }
    return {
      text: `${info.handDropAttackMajorPieces.join("・")}の打ち込み${info.handDropAttackMajorTargets}か所`,
      status:
        info.handDropAttackMajorTargets >= 4
          ? "very-good"
          : info.handDropAttackMajorTargets >= 1
            ? "good"
            : "neutral",
    };
  }

  private activityInfo(position: ImmutablePosition, color: Color, opponent: Color): ActivityInfo {
    const opponentKing = position.board.findKing(opponent);
    const ownKing = position.board.findKing(color);
    let attack = 0;
    let defense = 0;
    let third = 0;
    let attackPieceCount = 0;
    let promotedCount = 0;
    const handDrops = this.handDropInfo(position, color, opponent);
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (piece?.color !== color || piece.type === PieceType.KING) {
        continue;
      }
      if (this.isPromoted(piece.type)) {
        attack += 95;
        promotedCount += 1;
      }
      if (this.isEnemyCamp(square, color)) {
        attack += 70;
      }
      if (
        opponentKing &&
        (piece.type === PieceType.ROOK ||
          piece.type === PieceType.BISHOP ||
          piece.type === PieceType.HORSE ||
          piece.type === PieceType.DRAGON ||
          piece.type === PieceType.SILVER ||
          piece.type === PieceType.KNIGHT)
      ) {
        const attackPoint = Math.max(0, 90 - this.distance(square, opponentKing) * 15);
        attack += attackPoint;
        if (attackPoint >= 45 || this.distance(square, opponentKing) <= 3) {
          attackPieceCount += 1;
        }
      }
      if (ownKing && this.isDefenderPiece(piece.type)) {
        defense += Math.max(0, 80 - this.distance(square, ownKing) * 18);
      }
      if (this.isCentralSquare(square)) {
        third += 25;
      }
      third += Math.min(this.countLegalMovesFrom(position, color, square), 6) * 8;
    }
    const opponentKingPressure = opponentKing
      ? this.neighborsIncludingSelf(opponentKing).filter((square) =>
          position.board.hasPower(square, color),
        ).length
      : 0;
    attack += opponentKingPressure * 18;
    attack += Math.min(handDrops.attackTargets, 6) * 10;
    defense += Math.min(handDrops.defenseTargets, 4) * 8;
    third += Math.min(handDrops.thirdTargets, 8) * 5;
    return {
      attack,
      defense,
      third,
      attackPieceCount,
      promotedCount,
      opponentKingPressure,
      handDropAttackTargets: handDrops.attackTargets,
      handDropDefenseTargets: handDrops.defenseTargets,
      handDropThirdTargets: handDrops.thirdTargets,
      handDropAttackMajorTargets: handDrops.attackMajorTargets,
      handDropAttackPieces: handDrops.attackPieces,
      handDropAttackMajorPieces: handDrops.attackMajorPieces,
      handDropDefensePieces: handDrops.defensePieces,
      usefulDropSquares: handDrops.attackTargets + handDrops.defenseTargets,
      idlePieces: this.idlePieceTexts(position, color),
      idleKnights: this.idleKnightTexts(position, color),
      rookLine: this.rookBlockText(position, color),
      bishopLine: this.bishopLineText(position, color),
      kingLineWeaknesses: this.kingLineWeaknessTexts(position, color),
      ...this.majorLineAttackInfo(position, color, opponent),
    };
  }

  private countLegalMovesFrom(position: ImmutablePosition, color: Color, from: Square): number {
    const workingPosition = this.positionWithColor(position, color);
    const piece = workingPosition.board.at(from);
    if (piece?.color !== color) {
      return 0;
    }
    const seen = new Set<string>();
    for (const to of this.allSquares()) {
      const move = workingPosition.createMove(from, to);
      if (!move) {
        continue;
      }
      if (workingPosition.isValidMove(move)) {
        seen.add(move.usi);
      }
      const promoted = move.withPromote();
      if (promoted.usi !== move.usi && workingPosition.isValidMove(promoted)) {
        seen.add(promoted.usi);
      }
    }
    return seen.size;
  }

  private kingSafetyScoreFromInfo(info: CastleInfo): number {
    return (
      info.defenderCount * 65 +
      Math.min(info.defenderCount, 4) * 25 +
      info.horseCount * 70 +
      info.escapeCount * 25 +
      info.depth * 8 +
      info.networkEdges * 18 -
      info.enemyPressure * 55 +
      (info.castleSolidity === "high" ? 60 : info.castleSolidity === "low" ? -70 : 0) +
      (info.kingEscape === "wide" ? 45 : info.kingEscape === "narrow" ? -65 : 0) +
      (info.kingDistance === "far" ? 45 : info.kingDistance === "near" ? -55 : 0) +
      (info.defensiveThickness === "high" ? 40 : info.defensiveThickness === "low" ? -25 : 0) +
      (info.immediateDanger === "confirmed" ? -180 : info.immediateDanger === "likely" ? -100 : 0)
    );
  }

  private safetyComparisons(own: CastleInfo, enemy: CastleInfo): ThinkingGuideComparison[] {
    return [
      {
        id: "castle-name",
        label: "囲いの名称",
        self: {
          text: own.name || "明確な囲い名なし",
          status: own.name ? "good" : "neutral",
        },
        opponent: {
          text: enemy.name || "明確な囲い名なし",
          status: enemy.name ? "good" : "neutral",
        },
        evidence: "heuristic",
      },
      {
        id: "defenders",
        label: "囲いの枚数",
        self: this.defenderEvaluation(own),
        opponent: this.defenderEvaluation(enemy),
        evidence: "heuristic",
      },
      {
        id: "network",
        label: "連結度",
        self: this.networkEvaluation(own),
        opponent: this.networkEvaluation(enemy),
        evidence: "heuristic",
      },
      {
        id: "depth",
        label: "玉の深さ",
        self: this.depthEvaluation(own),
        opponent: this.depthEvaluation(enemy),
        evidence: "heuristic",
      },
      {
        id: "balance",
        label: "バランス",
        self: this.balanceEvaluation(own),
        opponent: this.balanceEvaluation(enemy),
        evidence: "heuristic",
      },
      {
        id: "safety-signals",
        label: "安全の内訳",
        self: this.safetySignalEvaluation(own),
        opponent: this.safetySignalEvaluation(enemy),
        evidence: "heuristic",
      },
    ];
  }

  private defenderEvaluation(info: CastleInfo): ThinkingGuideSideEvaluation {
    const horseText = info.horseCount === 0 ? "" : `、馬${info.horseCount}枚`;
    return {
      text: `金銀${info.defenderCount}枚${horseText}`,
      status:
        info.defenderCount >= 4 || (info.defenderCount >= 3 && info.horseCount !== 0)
          ? "very-good"
          : info.defenderCount >= 2
            ? "good"
            : info.defenderCount === 1
              ? "bad"
              : "very-bad",
    };
  }

  private networkEvaluation(info: CastleInfo): ThinkingGuideSideEvaluation {
    return {
      text:
        info.networkEdges >= 4
          ? `非常に高い (${info.networkEdges}本)`
          : info.networkEdges >= 2
            ? `高い (${info.networkEdges}本)`
            : info.networkEdges === 1
              ? "低い (1本)"
              : "低い (連結なし)",
      status:
        info.networkEdges >= 4
          ? "very-good"
          : info.networkEdges >= 2
            ? "good"
            : info.networkEdges === 1
              ? "bad"
              : "very-bad",
    };
  }

  private depthEvaluation(info: CastleInfo): ThinkingGuideSideEvaluation {
    return {
      text:
        info.depth >= 9
          ? "非常に深い"
          : info.depth >= 8
            ? "深い"
            : info.depth >= 7
              ? "やや深い"
              : "浅い",
      status:
        info.depth >= 9
          ? "very-good"
          : info.depth >= 8
            ? "good"
            : info.depth >= 7
              ? "neutral"
              : "bad",
    };
  }

  private balanceEvaluation(info: CastleInfo): ThinkingGuideSideEvaluation {
    const score = info.escapeCount * 35 - info.enemyPressure * 45;
    return {
      text: `逃げ道${info.escapeCount}か所、相手の利き${info.enemyPressure}か所`,
      status: statusFromScore(score),
    };
  }

  private safetySignalEvaluation(info: CastleInfo): ThinkingGuideSideEvaluation {
    const dangerText =
      info.immediateDanger === "confirmed"
        ? "即時危険あり"
        : info.immediateDanger === "likely"
          ? "危険候補あり"
          : "即時危険は低め";
    const text = `堅さ:${signalLevelText(info.castleSolidity)}、広さ:${escapeLevelText(
      info.kingEscape,
    )}、遠さ:${distanceLevelText(info.kingDistance)}、厚み:${signalLevelText(
      info.defensiveThickness,
    )}、${dangerText}`;
    const score =
      signalLevelScore(info.castleSolidity) +
      escapeLevelScore(info.kingEscape) +
      distanceLevelScore(info.kingDistance) +
      signalLevelScore(info.defensiveThickness) -
      dangerLevelPenalty(info.immediateDanger);
    return { text, status: statusFromScore(score * 80) };
  }

  private castleInfo(position: ImmutablePosition, color: Color): CastleInfo {
    const king = position.board.findKing(color);
    if (!king) {
      return {
        defenderCount: 0,
        horseCount: 0,
        escapeCount: 0,
        enemyPressure: 9,
        depth: 0,
        networkEdges: 0,
        battlefieldDistance: 0,
        thicknessCount: 0,
        castleSolidity: "unknown",
        kingEscape: "unknown",
        kingDistance: "unknown",
        defensiveThickness: "unknown",
        immediateDanger: "unknown",
      };
    }
    const opponent = reverseColor(color);
    let defenderCount = 0;
    let horseCount = 0;
    const defenderSquares: Square[] = [];
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (piece?.color !== color) {
        continue;
      }
      const distance = this.distance(square, king);
      if (distance <= 2 && this.isDefenderPiece(piece.type)) {
        defenderCount += 1;
        defenderSquares.push(square);
      }
      if (distance <= 2 && piece.type === PieceType.HORSE) {
        horseCount += 1;
      }
    }
    const escapeCount = this.countKingEscapes(position, color);
    const enemyPressure = this.neighborsIncludingSelf(king).filter((square) =>
      position.board.hasPower(square, opponent),
    ).length;
    const depth = this.normalizedSquare(king, color).rank;
    const networkEdges = this.countDefenderNetworkEdges(defenderSquares);
    const battlefieldDistance = this.kingBattlefieldDistance(position, king);
    const thicknessCount = this.defensiveThicknessCount(position, color, king);
    return {
      name: this.detectCastleName(position, color, king),
      defenderCount,
      horseCount,
      escapeCount,
      enemyPressure,
      depth,
      networkEdges,
      battlefieldDistance,
      thicknessCount,
      castleSolidity: this.castleSolidityLevel(defenderCount, horseCount, networkEdges, depth),
      kingEscape: this.kingEscapeLevel(escapeCount),
      kingDistance: this.kingDistanceLevel(battlefieldDistance),
      defensiveThickness: this.defensiveThicknessLevel(thicknessCount),
      immediateDanger: this.immediateDangerLevel(position, color, enemyPressure, escapeCount),
    };
  }

  private castleSolidityLevel(
    defenderCount: number,
    horseCount: number,
    networkEdges: number,
    depth: number,
  ): SafetySignalLevel {
    if ((defenderCount >= 3 && networkEdges >= 2) || (defenderCount >= 2 && horseCount >= 1)) {
      return "high";
    }
    if (defenderCount >= 2 || (defenderCount >= 1 && depth >= 8)) {
      return "medium";
    }
    return "low";
  }

  private kingEscapeLevel(escapeCount: number): EscapeSignalLevel {
    if (escapeCount >= 4) {
      return "wide";
    }
    if (escapeCount >= 2) {
      return "normal";
    }
    return "narrow";
  }

  private kingDistanceLevel(battlefieldDistance: number): DistanceSignalLevel {
    if (battlefieldDistance >= 5) {
      return "far";
    }
    if (battlefieldDistance >= 3) {
      return "normal";
    }
    return "near";
  }

  private defensiveThicknessLevel(thicknessCount: number): SafetySignalLevel {
    if (thicknessCount >= 4) {
      return "high";
    }
    if (thicknessCount >= 2) {
      return "medium";
    }
    return "low";
  }

  private immediateDangerLevel(
    position: ImmutablePosition,
    color: Color,
    enemyPressure: number,
    escapeCount: number,
  ): DangerSignalLevel {
    if (position.board.isChecked(color)) {
      return "confirmed";
    }
    if (enemyPressure >= 4 || (enemyPressure >= 2 && escapeCount <= 1)) {
      return "likely";
    }
    return "low";
  }

  private kingBattlefieldDistance(position: ImmutablePosition, king: Square): number {
    const battlefield = position.board.listNonEmptySquares().filter((square) => {
      const piece = position.board.at(square);
      return piece && position.board.hasPower(square, reverseColor(piece.color));
    });
    if (battlefield.length === 0) {
      return 9;
    }
    return Math.min(...battlefield.map((square) => this.distance(square, king)));
  }

  private defensiveThicknessCount(position: ImmutablePosition, color: Color, king: Square): number {
    let count = 0;
    const normalizedKing = this.normalizedSquare(king, color);
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (piece?.color !== color || piece.type === PieceType.KING) {
        continue;
      }
      const normalized = this.normalizedSquare(square, color);
      const distance = this.distance(square, king);
      const inFrontOfKing = normalized.rank < normalizedKing.rank;
      if (
        distance >= 2 &&
        distance <= 4 &&
        inFrontOfKing &&
        (this.isDefenderPiece(piece.type) || piece.type === PieceType.PAWN)
      ) {
        count += 1;
      }
    }
    return count;
  }

  private speedScore(info: SpeedInfo): number {
    if (info.engine?.scoreMate !== undefined) {
      return info.engine.scoreMate > 0 ? 900 : -900;
    }
    if (info.ownChecked) {
      return -450;
    }
    if (info.opponentChecked) {
      return 450;
    }
    if (info.opponentMateInOneCandidates !== 0) {
      return -650;
    }
    if (info.ownMateInOneCandidates !== 0) {
      return 650;
    }
    if (info.opponentForcedThreatmateCandidates !== 0) {
      return -600;
    }
    if (info.ownForcedThreatmateCandidates !== 0) {
      return 600;
    }
    const attackPressure = info.opponentKingPressure * 12 - info.ownKingPressure * 14;
    const escapePressure =
      (Math.max(0, 2 - info.opponentEscapeCount) - Math.max(0, 2 - info.ownEscapeCount)) * 35;
    const forcingChecks = info.forcingCheckCandidates * 25;
    const checkCandidateDiff =
      Math.max(-3, Math.min(3, info.ownCheckCandidates - info.opponentCheckCandidates)) * 12;
    const handDropContinuation =
      (info.ownDropCheckCandidates - info.opponentDropCheckCandidates) * 18 +
      (info.ownDropThreatmateCandidates - info.opponentDropThreatmateCandidates) * 30;
    const enginePVBonus = info.engine?.firstMoveGivesCheck ? 60 : 0;
    return (
      attackPressure +
      escapePressure +
      forcingChecks +
      checkCandidateDiff +
      handDropContinuation +
      enginePVBonus
    );
  }

  private speedComparisons(info: SpeedInfo): ThinkingGuideComparison[] {
    const evidence =
      info.engine?.scoreMate !== undefined || info.engine?.noMate ? "mateSearch" : "legalMoves";
    return [
      {
        id: "king-state",
        label: "玉の状態",
        self: this.ownKingStateEvaluation(info),
        opponent: this.opponentKingStateEvaluation(info),
        evidence,
      },
      {
        id: "attack-continuity",
        label: "攻めの継続性",
        self: {
          text: this.attackContinuityText(
            info.ownCheckCandidates,
            info.forcingCheckCandidates,
            info.ownDropCheckCandidates,
            info.ownDropThreatmateCandidates,
            info.opponentEscapeCount,
            info.opponentKingPressure,
            "相手玉",
          ),
          status: this.attackContinuityStatus(
            info.ownCheckCandidates,
            info.forcingCheckCandidates,
            info.ownDropCheckCandidates,
            info.ownDropThreatmateCandidates,
            info.opponentEscapeCount,
            info.opponentKingPressure,
          ),
        },
        opponent: {
          text: this.attackContinuityText(
            info.opponentCheckCandidates,
            0,
            info.opponentDropCheckCandidates,
            info.opponentDropThreatmateCandidates,
            info.ownEscapeCount,
            info.ownKingPressure,
            "自玉",
          ),
          status: this.attackContinuityStatus(
            info.opponentCheckCandidates,
            0,
            info.opponentDropCheckCandidates,
            info.opponentDropThreatmateCandidates,
            info.ownEscapeCount,
            info.ownKingPressure,
          ),
        },
        evidence: "legalMoves",
      },
    ];
  }

  private ownKingStateEvaluation(info: SpeedInfo): ThinkingGuideSideEvaluation {
    if (info.engine?.scoreMate !== undefined && info.engine.scoreMate < 0) {
      return { text: `${Math.abs(info.engine.scoreMate)}手詰みが見えています`, status: "very-bad" };
    }
    if (info.opponentMateInOneCandidates !== 0) {
      return { text: "一手詰み候補があります", status: "very-bad" };
    }
    if (info.ownChecked) {
      return { text: "王手がかかっています", status: "very-bad" };
    }
    if (info.opponentForcedThreatmateCandidates !== 0) {
      return {
        text: `相手の一手必至候補が${info.opponentForcedThreatmateCandidates}手あります`,
        status: "very-bad",
      };
    }
    if (info.opponentThreatmateCandidates !== 0) {
      return {
        text: `相手の詰めろ候補が${info.opponentThreatmateCandidates}手あります`,
        status: "bad",
      };
    }
    if (
      info.opponentCheckCandidates === 0 &&
      info.opponentThreatmateCandidates === 0 &&
      info.ownEscapeCount >= 2 &&
      info.ownKingPressure <= 1
    ) {
      return { text: "相手の王手候補はなく、一手詰めろもかかりにくい形", status: "good" };
    }
    return {
      text: `逃げ道${info.ownEscapeCount}か所、相手の王手候補${info.opponentCheckCandidates}手、詰めろ候補${info.opponentThreatmateCandidates}手`,
      status: statusFromScore(
        info.ownEscapeCount * 45 -
          info.opponentCheckCandidates * 55 -
          info.opponentThreatmateCandidates * 75 -
          info.ownKingPressure * 30,
      ),
    };
  }

  private opponentKingStateEvaluation(info: SpeedInfo): ThinkingGuideSideEvaluation {
    if (info.engine?.scoreMate !== undefined && info.engine.scoreMate > 0) {
      return { text: `${Math.abs(info.engine.scoreMate)}手詰みがあります`, status: "very-bad" };
    }
    if (info.ownMateInOneCandidates !== 0) {
      return { text: "一手詰み候補があります", status: "very-bad" };
    }
    if (info.opponentChecked) {
      return { text: "王手がかかっています", status: "very-bad" };
    }
    if (info.ownForcedThreatmateCandidates !== 0) {
      return {
        text: `自分の一手必至候補が${info.ownForcedThreatmateCandidates}手あります`,
        status: "very-bad",
      };
    }
    if (info.ownThreatmateCandidates !== 0) {
      return {
        text: `自分の詰めろ候補が${info.ownThreatmateCandidates}手あります`,
        status: "bad",
      };
    }
    if (
      info.ownCheckCandidates === 0 &&
      info.ownThreatmateCandidates === 0 &&
      info.opponentEscapeCount >= 2 &&
      info.opponentKingPressure <= 1
    ) {
      return { text: "自分の王手候補はなく、一手詰めろもかかりにくい形", status: "good" };
    }
    return {
      text: `逃げ道${info.opponentEscapeCount}か所、自分の王手候補${info.ownCheckCandidates}手、詰めろ候補${info.ownThreatmateCandidates}手`,
      status: statusFromScore(
        info.opponentEscapeCount * 45 -
          info.ownCheckCandidates * 55 -
          info.ownThreatmateCandidates * 75 -
          info.opponentKingPressure * 30,
      ),
    };
  }

  private attackContinuityText(
    checkCandidates: number,
    forcingCheckCandidates: number,
    dropCheckCandidates: number,
    dropThreatmateCandidates: number,
    targetEscapeCount: number,
    targetPressure: number,
    targetLabel: string,
  ): string {
    if (
      checkCandidates === 0 &&
      targetPressure === 0 &&
      dropCheckCandidates === 0 &&
      dropThreatmateCandidates === 0
    ) {
      return "攻めれていない";
    }
    const attackPieceText =
      targetPressure >= 3
        ? "3枚以上の攻め"
        : targetPressure === 2
          ? "2枚の攻め"
          : targetPressure === 1
            ? "1枚の攻めで細い"
            : "王手候補中心の攻め";
    const forcingText =
      forcingCheckCandidates === 0 ? "" : `、応手が少ない王手${forcingCheckCandidates}手`;
    const dropTexts = [
      dropCheckCandidates === 0 ? undefined : `持ち駒の王手${dropCheckCandidates}手`,
      dropThreatmateCandidates === 0
        ? undefined
        : `持ち駒の詰めろ候補${dropThreatmateCandidates}手`,
    ].filter((text): text is string => !!text);
    const dropText = dropTexts.length === 0 ? "" : `、${dropTexts.join("・")}`;
    return `${attackPieceText}、王手候補${checkCandidates}手${forcingText}${dropText}、${targetLabel}の逃げ道${targetEscapeCount}か所`;
  }

  private attackContinuityStatus(
    checkCandidates: number,
    forcingCheckCandidates: number,
    dropCheckCandidates: number,
    dropThreatmateCandidates: number,
    targetEscapeCount: number,
    targetPressure: number,
  ): ThinkingGuideSideStatus {
    const score =
      checkCandidates * 35 +
      forcingCheckCandidates * 55 +
      dropCheckCandidates * 35 +
      dropThreatmateCandidates * 55 +
      targetPressure * 25 -
      targetEscapeCount * 30;
    if (
      checkCandidates === 0 &&
      targetPressure === 0 &&
      dropCheckCandidates === 0 &&
      dropThreatmateCandidates === 0
    ) {
      return "bad";
    }
    return statusFromScore(score);
  }

  private safetyEvidence(own: CastleInfo, enemy: CastleInfo): string[] {
    const evidence = [
      own.name ? `自玉は${own.name}の形です。` : "自玉の囲い名はまだ明確ではありません。",
      `自玉周辺の金銀は${own.defenderCount}枚、馬は${own.horseCount}枚、逃げ道は${own.escapeCount}か所です。`,
      `玉の深さは自陣側から${own.depth}段目で、守備駒の連結は${own.networkEdges}本です。`,
      `自玉周辺へ届く相手の利きは${own.enemyPressure}か所です。`,
    ];
    if (enemy.name) {
      evidence.push(`相手玉は${enemy.name}の形です。`);
    }
    return evidence;
  }

  private activityEvidence(info: ActivityInfo): string[] {
    const evidence: string[] = [];
    evidence.push(
      `攻めの働きは${info.attack}点、守りの働きは${info.defense}点、中央や可動域など第三の働きは${info.third}点です。`,
    );
    if (info.handDropAttackTargets !== 0) {
      evidence.push(
        `持ち駒の${info.handDropAttackPieces.join("・")}は相手玉周辺へ打てる余地があります。`,
      );
    }
    if (info.handDropDefenseTargets !== 0) {
      evidence.push(
        `持ち駒の${info.handDropDefensePieces.join("・")}は自玉周辺の受けにも使えます。`,
      );
    }
    if (
      info.handDropAttackTargets === 0 &&
      info.handDropDefenseTargets === 0 &&
      info.handDropThirdTargets === 0
    ) {
      evidence.push("持ち駒の打ち込み余地は今の盤面では少なめです。");
    } else {
      evidence.push(`中央や敵陣を含む持ち駒の打ち込み余地は${info.handDropThirdTargets}か所です。`);
    }
    if (info.idleKnights.length !== 0) {
      evidence.push(`${info.idleKnights.join("と")}がまだ使えていません。`);
    }
    const otherIdlePieces = info.idlePieces.filter((piece) => !info.idleKnights.includes(piece));
    if (otherIdlePieces.length !== 0) {
      evidence.push(`${otherIdlePieces.slice(0, 3).join("・")}は攻守から遠い遊び駒候補です。`);
    }
    if (info.rookLine) {
      evidence.push(info.rookLine);
    }
    if (info.bishopLine) {
      evidence.push(info.bishopLine);
    }
    if (info.promotedCount !== 0) {
      evidence.push(`手番側の成駒は${info.promotedCount}枚あり、攻めの働きに入れています。`);
    }
    evidence.push(`相手玉周辺への利きは${info.opponentKingPressure}か所です。`);
    return evidence;
  }

  private speedEvidence(info: SpeedInfo): string[] {
    const evidence: string[] = [];
    if (info.engine) {
      evidence.push(...this.engineSpeedEvidence(info.engine));
    }
    if (info.ownChecked) {
      evidence.push("自玉に王手がかかっているため、まず王手を解消する必要があります。");
    } else if (info.opponentChecked) {
      evidence.push("相手玉に王手がかかっており、攻めを継続できる可能性があります。");
    }
    if (info.ownMateInOneCandidates !== 0) {
      evidence.push(`相手玉への一手詰み候補が${info.ownMateInOneCandidates}手あります。`);
    }
    if (info.opponentMateInOneCandidates !== 0) {
      evidence.push(
        `自玉に一手詰み候補が${info.opponentMateInOneCandidates}手あるため、受けが最優先です。`,
      );
    }
    if (info.ownThreatmateCandidates !== 0) {
      evidence.push(
        `相手玉へ、放置すると一手詰みになる詰めろ候補が${info.ownThreatmateCandidates}手あります。`,
      );
    }
    if (info.opponentThreatmateCandidates !== 0) {
      evidence.push(
        `自玉に、放置すると一手詰みになる詰めろ候補が${info.opponentThreatmateCandidates}手あります。`,
      );
    }
    if (info.ownForcedThreatmateCandidates !== 0) {
      evidence.push(
        `相手のどの応手にも一手詰みが残る一手必至候補が${info.ownForcedThreatmateCandidates}手あります。`,
      );
    }
    if (info.opponentForcedThreatmateCandidates !== 0) {
      evidence.push(
        `自玉に、どの応手でも一手詰みが残る一手必至候補が${info.opponentForcedThreatmateCandidates}手あります。`,
      );
    }
    evidence.push(
      `手番側の王手候補は${info.ownCheckCandidates}手、相手側の王手候補は${info.opponentCheckCandidates}手です。`,
    );
    evidence.push(
      `自玉の逃げ道は${info.ownEscapeCount}か所、相手玉の逃げ道は${info.opponentEscapeCount}か所です。`,
    );
    if (info.forcingCheckCandidates !== 0) {
      evidence.push(
        `相手の応手が少ない王手候補は${info.forcingCheckCandidates}手あり、攻めを継続できる可能性があります。`,
      );
    }
    if (info.ownDropCheckCandidates !== 0 || info.ownDropThreatmateCandidates !== 0) {
      evidence.push(
        `持ち駒投入後の攻めは、王手${info.ownDropCheckCandidates}手、詰めろ候補${info.ownDropThreatmateCandidates}手です。`,
      );
    }
    if (info.opponentDropCheckCandidates !== 0 || info.opponentDropThreatmateCandidates !== 0) {
      evidence.push(
        `相手の持ち駒投入後の攻めは、王手${info.opponentDropCheckCandidates}手、詰めろ候補${info.opponentDropThreatmateCandidates}手です。`,
      );
    }
    if (
      info.ownMateInOneCandidates === 0 &&
      info.opponentMateInOneCandidates === 0 &&
      info.ownThreatmateCandidates === 0 &&
      info.opponentThreatmateCandidates === 0 &&
      info.ownForcedThreatmateCandidates === 0 &&
      info.opponentForcedThreatmateCandidates === 0 &&
      info.engine?.scoreMate === undefined
    ) {
      evidence.push(
        info.engine
          ? "USI解析は接続済みですが、詰みは見つかっていません。王手候補だけでは速度優勢と断定しません。"
          : "USI解析が未接続なので、王手候補だけでは速度優勢と断定しません。",
      );
    }
    if (info.opponentCheckCandidates >= 2 && info.ownEscapeCount <= 1) {
      evidence.push("自玉は王手候補が多く逃げ道も少ないため、受けを確認したい形です。");
    } else if (
      info.opponentCheckCandidates === 0 &&
      info.opponentThreatmateCandidates === 0 &&
      info.ownEscapeCount >= 2 &&
      info.ownKingPressure <= 1
    ) {
      evidence.push(
        "自玉への王手候補はなく、一手詰めろもかかりにくいため、相手玉への詰めろ作りを考えやすい形です。",
      );
    }
    if (info.ownCheckCandidates >= 2 && info.opponentEscapeCount <= 1) {
      evidence.push("相手玉は逃げ道が少なく、王手や詰めろ候補を探す価値があります。");
    }
    if (
      info.ownCheckCandidates !== 0 &&
      info.forcingCheckCandidates === 0 &&
      info.opponentEscapeCount >= 2
    ) {
      evidence.push("王手候補はありますが相手玉に逃げ道があり、攻めが切れる可能性も確認します。");
    }
    return evidence;
  }

  private speedInfo(
    position: ImmutablePosition,
    color: Color,
    opponent: Color,
    context: ThinkingGuideContext,
  ): SpeedInfo {
    return {
      ownChecked: position.board.isChecked(color),
      opponentChecked: position.board.isChecked(opponent),
      ownCheckCandidates: this.countLegalCheckCandidates(position, color),
      opponentCheckCandidates: this.countLegalCheckCandidates(position, opponent),
      ownMateInOneCandidates: this.countMateInOneCandidates(position, color),
      opponentMateInOneCandidates: this.countMateInOneCandidates(position, opponent),
      ownThreatmateCandidates: this.countThreatmateCandidates(position, color),
      opponentThreatmateCandidates: this.countThreatmateCandidates(position, opponent),
      ownForcedThreatmateCandidates: this.countForcedThreatmateCandidates(position, color),
      opponentForcedThreatmateCandidates: this.countForcedThreatmateCandidates(position, opponent),
      ownEscapeCount: this.countKingEscapes(position, color),
      opponentEscapeCount: this.countKingEscapes(position, opponent),
      ownKingPressure: this.kingPressure(position, color),
      opponentKingPressure: this.kingPressure(position, opponent),
      forcingCheckCandidates: this.countForcingCheckCandidates(position, color),
      ownDropCheckCandidates: this.countHandDropCheckCandidates(position, color),
      opponentDropCheckCandidates: this.countHandDropCheckCandidates(position, opponent),
      ownDropThreatmateCandidates: this.countHandDropThreatmateCandidates(position, color),
      opponentDropThreatmateCandidates: this.countHandDropThreatmateCandidates(position, opponent),
      engine: color === position.color ? this.engineSpeedInfo(position, context) : undefined,
    };
  }

  private engineSpeedInfo(
    position: ImmutablePosition,
    context: ThinkingGuideContext,
  ): EngineSpeedInfo | undefined {
    const line = this.primaryEngineLine(context);
    if (!line) {
      return undefined;
    }
    const firstMove = this.engineFirstMove(position, line);
    return {
      sourceLabel: line.sourceLabel,
      depth: line.depth,
      score: line.score,
      scoreMate: line.scoreMate,
      noMate: line.noMate,
      lowerBound: line.lowerBound,
      upperBound: line.upperBound,
      firstMoveText: firstMove ? formatMove(position, firstMove) : undefined,
      firstMoveGivesCheck: firstMove ? this.givesCheck(position, firstMove) : undefined,
    };
  }

  private primaryEngineLine(context: ThinkingGuideContext): ThinkingGuideEngineLine | undefined {
    const lines = context.engineLines?.filter(
      (line) =>
        line.score !== undefined ||
        line.scoreMate !== undefined ||
        line.noMate ||
        line.pv?.length ||
        line.usiPV?.length,
    );
    if (!lines?.length) {
      return undefined;
    }
    return [...lines].sort((a, b) => {
      const matePriority =
        (b.scoreMate !== undefined ? 1 : 0) - (a.scoreMate !== undefined ? 1 : 0);
      if (matePriority !== 0) {
        return matePriority;
      }
      const noMatePriority = (b.noMate ? 1 : 0) - (a.noMate ? 1 : 0);
      if (noMatePriority !== 0) {
        return noMatePriority;
      }
      return (b.depth || 0) - (a.depth || 0);
    })[0];
  }

  private engineFirstMove(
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

  private engineSpeedEvidence(info: EngineSpeedInfo): string[] {
    const evidence: string[] = [];
    const source = info.sourceLabel || "USI解析";
    const depth = info.depth !== undefined ? `深さ${info.depth}の` : "";
    if (info.scoreMate !== undefined) {
      const ply = Math.abs(info.scoreMate);
      evidence.push(
        info.scoreMate > 0
          ? `${source}の${depth}詰み情報では、手番側に${ply}手詰みがあります。`
          : `${source}の${depth}詰み情報では、手番側の玉に${ply}手詰みが見えています。`,
      );
    } else if (info.noMate) {
      evidence.push(
        `${source}の詰み探索では、手番側からの詰みは見つかっていません。王手候補は攻めの手掛かりとして扱い、速度優勢とは断定しません。`,
      );
    } else if (info.score !== undefined) {
      const bound = info.lowerBound ? "以上" : info.upperBound ? "以下" : "";
      evidence.push(
        `${source}の評価値は手番側から見て${info.score}${bound}です。評価値だけで速度を決めず、読み筋と王手候補も合わせて見ます。`,
      );
    }
    if (info.firstMoveText) {
      evidence.push(
        `${source}の読み筋の初手は${info.firstMoveText}です。${
          info.firstMoveGivesCheck
            ? "王手なので速度評価に少し加点しています。"
            : "王手以外の手なので、詰めろや攻防の意味を確認します。"
        }`,
      );
    }
    return evidence;
  }

  private kingPressure(position: ImmutablePosition, color: Color): number {
    const king = position.board.findKing(color);
    if (!king) {
      return 0;
    }
    const opponent = reverseColor(color);
    return this.neighborsIncludingSelf(king).filter((square) =>
      position.board.hasPower(square, opponent),
    ).length;
  }

  private buildPriorityMap(phase: ThinkingGuidePhase): Record<ThinkingGuideFactor, number> {
    return Object.fromEntries(
      phasePriorities[phase].map((factor, index) => [factor, index + 1]),
    ) as Record<ThinkingGuideFactor, number>;
  }

  private defaultPolicyFactors(category: ThinkingGuideAdviceCategory): ThinkingGuideFactor[] {
    switch (category) {
      case ThinkingGuideAdviceCategory.FORCE:
        return [ThinkingGuideFactor.SPEED, ThinkingGuideFactor.ACTIVITY];
      case ThinkingGuideAdviceCategory.SLOW:
        return [ThinkingGuideFactor.MATERIAL, ThinkingGuideFactor.SAFETY];
      case ThinkingGuideAdviceCategory.DEFEND:
        return [ThinkingGuideFactor.SPEED, ThinkingGuideFactor.SAFETY];
      case ThinkingGuideAdviceCategory.PREPARE:
        return [ThinkingGuideFactor.ACTIVITY, ThinkingGuideFactor.SAFETY];
      case ThinkingGuideAdviceCategory.COUNTER:
        return [
          ThinkingGuideFactor.MATERIAL,
          ThinkingGuideFactor.SAFETY,
          ThinkingGuideFactor.ACTIVITY,
        ];
      case ThinkingGuideAdviceCategory.AVOID_RACE:
        return [
          ThinkingGuideFactor.MATERIAL,
          ThinkingGuideFactor.SPEED,
          ThinkingGuideFactor.SAFETY,
        ];
    }
  }

  private phaseBlendText(scores: Record<ThinkingGuidePhase, number>): string {
    const ranked = (Object.entries(scores) as Array<[ThinkingGuidePhase, number]>).sort(
      ([, a], [, b]) => b - a,
    );
    const [primaryPhase, primaryScore] = ranked[0];
    const [secondaryPhase, secondaryScore] = ranked[1];
    if (primaryScore - secondaryScore <= 20) {
      return `${phaseName(primaryPhase)}寄り（${phaseName(secondaryPhase)}も近い）`;
    }
    return phaseName(primaryPhase);
  }

  private isSittingKing(position: ImmutablePosition, color: Color): boolean {
    const king = position.board.findKing(color);
    if (!king) {
      return false;
    }
    const normalized = this.normalizedSquare(king, color);
    return normalized.rank >= 8 && normalized.file >= 4 && normalized.file <= 6;
  }

  private kingRookProximity(position: ImmutablePosition, color: Color): boolean {
    const king = position.board.findKing(color);
    if (!king) {
      return false;
    }
    return position.board.listNonEmptySquares().some((square) => {
      const piece = position.board.at(square);
      return (
        piece?.color === color &&
        (piece.type === PieceType.ROOK || piece.type === PieceType.DRAGON) &&
        this.distance(square, king) <= 2
      );
    });
  }

  private attackDefenseBalance(info?: ActivityInfo): AttackDefenseBalance {
    if (!info) {
      return "balanced";
    }
    if (info.attackPieceCount <= 1 && info.attack < 80) {
      return "thin";
    }
    if (info.defense - info.attack >= 120) {
      return "defense-heavy";
    }
    if (info.attack - info.defense >= 120) {
      return "attack-heavy";
    }
    return "balanced";
  }

  private attackContinuity(info?: ActivityInfo, speedInfo?: SpeedInfo): AttackContinuity {
    if (!info) {
      return "unknown";
    }
    if (
      (speedInfo?.ownThreatmateCandidates || 0) > 0 ||
      (speedInfo?.ownForcedThreatmateCandidates || 0) > 0 ||
      info.attackPieceCount >= 3
    ) {
      return "strong";
    }
    if (
      info.attackPieceCount >= 2 ||
      info.handDropAttackTargets >= 2 ||
      (speedInfo?.ownDropThreatmateCandidates || 0) > 0
    ) {
      return "normal";
    }
    if (info.attackPieceCount === 1 || info.handDropAttackTargets === 1) {
      return "thin";
    }
    return "none";
  }

  private buildItem(
    factor: ThinkingGuideFactor,
    analysis: FactorAnalysis,
    priority: number,
  ): ThinkingGuideItem {
    const advantage = toAdvantage(analysis.score);
    return {
      factor,
      label: factorName(factor),
      priority,
      priorityClass: `priority-${priority}`,
      advantageClass: `advantage-${advantage}`,
      value: t.thinkingGuideAdvantage[advantage],
      detail: detailText(factor, analysis),
      comparisons: analysis.comparisons,
    };
  }

  private countHandPieces(position: ImmutablePosition, color: Color): number {
    return handPieceTypes.reduce(
      (sum, pieceType) => sum + position.hand(color).count(pieceType),
      0,
    );
  }

  private idleKnightTexts(position: ImmutablePosition, color: Color): string[] {
    return position.board
      .listNonEmptySquares()
      .flatMap((square) => {
        const piece = position.board.at(square);
        if (piece?.color !== color || piece.type !== PieceType.KNIGHT) {
          return [];
        }
        const normalized = this.normalizedSquare(square, color);
        if (normalized.rank !== 9 || (normalized.file !== 2 && normalized.file !== 8)) {
          return [];
        }
        return [normalized.file >= 7 ? "左の桂馬" : "右の桂馬"];
      })
      .sort();
  }

  private idlePieceTexts(position: ImmutablePosition, color: Color): string[] {
    const idle = [...this.idleKnightTexts(position, color)];
    const ownKing = position.board.findKing(color);
    const opponentKing = position.board.findKing(reverseColor(color));
    if (!ownKing || !opponentKing) {
      return idle;
    }
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (
        piece?.color !== color ||
        piece.type === PieceType.KING ||
        piece.type === PieceType.PAWN ||
        this.isPromoted(piece.type)
      ) {
        continue;
      }
      const pieceName = displayPieceName(piece.type);
      if (piece.type === PieceType.KNIGHT && idle.some((text) => text.includes(pieceName))) {
        continue;
      }
      const distanceToOwnKing = this.distance(square, ownKing);
      const distanceToOpponentKing = this.distance(square, opponentKing);
      const mobility = this.countLegalMovesFrom(position, color, square);
      if (distanceToOwnKing >= 4 && distanceToOpponentKing >= 4 && mobility <= 2) {
        idle.push(`${pieceName}(${square.file}${square.rank})`);
      }
    }
    return [...new Set(idle)].slice(0, 4).sort();
  }

  private rookBlockText(position: ImmutablePosition, color: Color): string | undefined {
    const rook = position.board.listNonEmptySquares().find((square) => {
      const piece = position.board.at(square);
      return piece?.color === color && piece.type === PieceType.ROOK;
    });
    if (!rook) {
      return undefined;
    }
    const direction = color === Color.BLACK ? -1 : 1;
    for (let rank = rook.rank + direction; rank >= 1 && rank <= 9; rank += direction) {
      const square = new Square(rook.file, rank);
      const piece = position.board.at(square);
      if (!piece) {
        continue;
      }
      return piece.color === color
        ? "飛車道が自分の駒で止まっています。"
        : "飛車道の先で相手の駒にぶつかっています。";
    }
    return "飛車道は通っています。";
  }

  private bishopLineText(position: ImmutablePosition, color: Color): string | undefined {
    const bishop = position.board.listNonEmptySquares().find((square) => {
      const piece = position.board.at(square);
      return (
        piece?.color === color &&
        (piece.type === PieceType.BISHOP || piece.type === PieceType.HORSE)
      );
    });
    if (!bishop) {
      return undefined;
    }
    let ownBlock = 0;
    let opponentContact = 0;
    const directions = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];
    for (const [fileStep, rankStep] of directions) {
      for (
        let file = bishop.file + fileStep, rank = bishop.rank + rankStep;
        file >= 1 && file <= 9 && rank >= 1 && rank <= 9;
        file += fileStep, rank += rankStep
      ) {
        const piece = position.board.at(new Square(file, rank));
        if (!piece) {
          continue;
        }
        if (piece.color === color) {
          ownBlock += 1;
        } else {
          opponentContact += 1;
        }
        break;
      }
    }
    if (opponentContact >= 2) {
      return "角筋は相手の駒に複数当たっています。";
    }
    if (ownBlock >= 3) {
      return "角筋が自分の駒で止まり気味です。";
    }
    if (ownBlock === 0) {
      return "角筋は広く通っています。";
    }
    return undefined;
  }

  private kingLineWeaknessTexts(position: ImmutablePosition, color: Color): string[] {
    const king = position.board.findKing(color);
    if (!king) {
      return [];
    }
    const opponent = reverseColor(color);
    const diagonalWeakness = this.diagonalDirections().some(([fileStep, rankStep]) => {
      const square = new Square(king.file + fileStep, king.rank + rankStep);
      if (!square.valid || !position.board.hasPower(square, opponent)) {
        return false;
      }
      const piece = position.board.at(square);
      return piece?.color !== color || !this.isDefenderPiece(piece.type);
    });
    const majorLineWeakness = this.majorLineWeaknessText(position, color, king);
    const knightWeakness = this.knightAttackWeaknessText(position, color, king);
    const weaknesses: string[] = [];
    if (diagonalWeakness) {
      weaknesses.push("こびんに相手の利きがあります");
    }
    if (majorLineWeakness) {
      weaknesses.push(majorLineWeakness);
    }
    if (knightWeakness) {
      weaknesses.push(knightWeakness);
    }
    return weaknesses;
  }

  private majorLineWeaknessText(
    position: ImmutablePosition,
    color: Color,
    king: Square,
  ): string | undefined {
    const lines = [
      ...this.orthogonalDirections().map(
        ([fileStep, rankStep]) => [fileStep, rankStep, [PieceType.ROOK, PieceType.DRAGON]] as const,
      ),
      ...this.diagonalDirections().map(
        ([fileStep, rankStep]) =>
          [fileStep, rankStep, [PieceType.BISHOP, PieceType.HORSE]] as const,
      ),
    ];
    for (const [fileStep, rankStep, pieceTypes] of lines) {
      const result = this.majorLineWeaknessOnRay(
        position,
        color,
        king,
        fileStep,
        rankStep,
        pieceTypes,
      );
      if (result) {
        return result;
      }
    }
    return undefined;
  }

  private majorLineWeaknessOnRay(
    position: ImmutablePosition,
    color: Color,
    king: Square,
    fileStep: number,
    rankStep: number,
    pieceTypes: readonly PieceType[],
  ): string | undefined {
    const blockSquares: Square[] = [];
    for (
      let file = king.file + fileStep, rank = king.rank + rankStep;
      file >= 1 && file <= 9 && rank >= 1 && rank <= 9;
      file += fileStep, rank += rankStep
    ) {
      const square = new Square(file, rank);
      const piece = position.board.at(square);
      if (!piece) {
        blockSquares.push(square);
        continue;
      }
      if (piece.color !== color && pieceTypes.includes(piece.type)) {
        const blockableWithPawn =
          position.hand(color).count(PieceType.PAWN) !== 0 &&
          blockSquares.some((blockSquare) =>
            this.isLegalDrop(position, color, PieceType.PAWN, blockSquare),
          );
        const suffix = blockableWithPawn ? "（歩で止められる筋）" : "（歩では受けにくい筋）";
        return `玉のラインに相手の大駒があります${suffix}`;
      }
      return undefined;
    }
    return undefined;
  }

  private knightAttackWeaknessText(
    position: ImmutablePosition,
    color: Color,
    king: Square,
  ): string | undefined {
    const opponent = reverseColor(color);
    const kingZone = new Set(this.neighborsIncludingSelf(king).map((square) => square.index));
    let attacksKing = false;
    let attacksKingZone = false;
    for (const from of position.board.listNonEmptySquares()) {
      const piece = position.board.at(from);
      if (piece?.color !== opponent || piece.type !== PieceType.KNIGHT) {
        continue;
      }
      for (const attack of this.knightAttackSquares(from, opponent)) {
        if (attack.equals(king)) {
          attacksKing = true;
        }
        if (kingZone.has(attack.index)) {
          attacksKingZone = true;
        }
      }
    }
    if (attacksKing) {
      return "玉に相手桂の利きがあります";
    }
    if (attacksKingZone) {
      return "玉周辺に相手桂の利きがあります";
    }
    return undefined;
  }

  private majorLineAttackInfo(
    position: ImmutablePosition,
    color: Color,
    opponent: Color,
  ): Pick<ActivityInfo, "majorLineAttackTargets" | "majorLineAttackPieces"> {
    const opponentKing = position.board.findKing(opponent);
    if (!opponentKing) {
      return { majorLineAttackTargets: 0, majorLineAttackPieces: [] };
    }
    const targetZone = new Set(
      this.neighborsIncludingSelf(opponentKing).map((square) => square.index),
    );
    let targets = 0;
    const pieces = new Set<string>();
    for (const from of position.board.listNonEmptySquares()) {
      const piece = position.board.at(from);
      if (
        piece?.color !== color ||
        ![PieceType.ROOK, PieceType.BISHOP, PieceType.HORSE, PieceType.DRAGON].includes(piece.type)
      ) {
        continue;
      }
      for (const [fileStep, rankStep] of this.majorPieceLineDirections(piece.type)) {
        if (this.rayReachesZone(position, from, color, fileStep, rankStep, targetZone)) {
          targets += 1;
          pieces.add(displayPieceName(piece.type));
        }
      }
    }
    return { majorLineAttackTargets: targets, majorLineAttackPieces: [...pieces] };
  }

  private rayReachesZone(
    position: ImmutablePosition,
    from: Square,
    color: Color,
    fileStep: number,
    rankStep: number,
    targetZone: Set<number>,
  ): boolean {
    for (
      let file = from.file + fileStep, rank = from.rank + rankStep;
      file >= 1 && file <= 9 && rank >= 1 && rank <= 9;
      file += fileStep, rank += rankStep
    ) {
      const square = new Square(file, rank);
      const piece = position.board.at(square);
      if (targetZone.has(square.index)) {
        return !piece || piece.color !== color;
      }
      if (!piece) {
        continue;
      }
      return false;
    }
    return false;
  }

  private diagonalDirections(): Array<[number, number]> {
    return [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];
  }

  private orthogonalDirections(): Array<[number, number]> {
    return [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
  }

  private majorPieceLineDirections(pieceType: PieceType): Array<[number, number]> {
    switch (pieceType) {
      case PieceType.ROOK:
      case PieceType.DRAGON:
        return this.orthogonalDirections();
      case PieceType.BISHOP:
      case PieceType.HORSE:
        return this.diagonalDirections();
      default:
        return [];
    }
  }

  private knightAttackSquares(from: Square, color: Color): Square[] {
    const rankStep = color === Color.BLACK ? -2 : 2;
    return [
      new Square(from.file - 1, from.rank + rankStep),
      new Square(from.file + 1, from.rank + rankStep),
    ].filter((square) => square.valid);
  }

  private handDropInfo(position: ImmutablePosition, color: Color, opponent: Color) {
    const opponentKing = position.board.findKing(opponent);
    const ownKing = position.board.findKing(color);
    const attackZone = opponentKing
      ? new Set(this.neighborsIncludingSelf(opponentKing).map((square) => square.index))
      : new Set<number>();
    const defenseZone = ownKing
      ? new Set(this.neighborsIncludingSelf(ownKing).map((square) => square.index))
      : new Set<number>();
    let attackTargets = 0;
    let defenseTargets = 0;
    let thirdTargets = 0;
    let attackMajorTargets = 0;
    const attackPieces: string[] = [];
    const attackMajorPieces: string[] = [];
    const defensePieces: string[] = [];
    for (const pieceType of handPieceTypes) {
      if (position.hand(color).count(pieceType) === 0) {
        continue;
      }
      let pieceAttackTargets = 0;
      let pieceDefenseTargets = 0;
      let pieceThirdTargets = 0;
      for (const to of this.allSquares()) {
        if (!this.isLegalDrop(position, color, pieceType, to)) {
          continue;
        }
        if (attackZone.has(to.index)) {
          pieceAttackTargets += 1;
        }
        if (defenseZone.has(to.index)) {
          pieceDefenseTargets += 1;
        }
        if (this.isCentralSquare(to) || this.isEnemyCamp(to, color)) {
          pieceThirdTargets += 1;
        }
      }
      if (pieceAttackTargets !== 0) {
        attackPieces.push(displayPieceName(pieceType));
        if (pieceType === PieceType.ROOK || pieceType === PieceType.BISHOP) {
          attackMajorPieces.push(displayPieceName(pieceType));
          attackMajorTargets += pieceAttackTargets;
        }
      }
      if (pieceDefenseTargets !== 0) {
        defensePieces.push(displayPieceName(pieceType));
      }
      attackTargets += pieceAttackTargets;
      defenseTargets += pieceDefenseTargets;
      thirdTargets += pieceThirdTargets;
    }
    return {
      attackTargets,
      defenseTargets,
      thirdTargets,
      attackMajorTargets,
      attackPieces,
      attackMajorPieces,
      defensePieces,
    };
  }

  private isLegalDrop(
    position: ImmutablePosition,
    color: Color,
    pieceType: PieceType,
    to: Square,
  ): boolean {
    const workingPosition = this.positionWithColor(position, color);
    const move = workingPosition.createMove(pieceType, to);
    return move !== null && workingPosition.isValidMove(move);
  }

  private positionWithColor(position: ImmutablePosition, color: Color): ImmutablePosition {
    if (position.color === color) {
      return position;
    }
    const copy = position.clone();
    copy.setColor(color);
    return copy;
  }

  private countKingEscapes(position: ImmutablePosition, color: Color): number {
    const workingPosition = this.positionWithColor(position, color);
    const king = workingPosition.board.findKing(color);
    if (!king) {
      return 0;
    }
    return this.neighborsIncludingSelf(king).filter((square) => {
      if (square.equals(king)) {
        return false;
      }
      const move = workingPosition.createMove(king, square);
      return move !== null && workingPosition.isValidMove(move);
    }).length;
  }

  private countLegalCheckCandidates(position: ImmutablePosition, color: Color): number {
    const workingPosition = this.positionWithColor(position, color);
    return this.listLegalMovesForSideToMove(workingPosition).filter((move) =>
      this.givesCheck(workingPosition, move),
    ).length;
  }

  private countForcingCheckCandidates(position: ImmutablePosition, color: Color): number {
    const workingPosition = this.positionWithColor(position, color);
    return this.listLegalMovesForSideToMove(workingPosition).filter((move) => {
      const next = workingPosition.clone();
      if (!next.doMove(move) || !next.board.isChecked(next.color)) {
        return false;
      }
      return this.listLegalMovesForSideToMove(next).length <= 2;
    }).length;
  }

  private countHandDropCheckCandidates(position: ImmutablePosition, color: Color): number {
    const workingPosition = this.positionWithColor(position, color);
    return this.listLegalMovesForSideToMove(workingPosition).filter(
      (move) => this.isHandDropMove(move) && this.givesCheck(workingPosition, move),
    ).length;
  }

  private countHandDropThreatmateCandidates(position: ImmutablePosition, color: Color): number {
    const workingPosition = this.positionWithColor(position, color);
    return this.threatmateCandidateMoves(workingPosition, color, {
      dropOnly: true,
      maxMoves: MAX_THREATMATE_CANDIDATE_MOVES,
    }).filter((move) => {
      const next = workingPosition.clone();
      if (!next.doMove(move)) {
        return false;
      }
      return this.hasMateInOneCandidate(next, color);
    }).length;
  }

  private countMateInOneCandidates(position: ImmutablePosition, color: Color): number {
    const workingPosition = this.positionWithColor(position, color);
    return this.listLegalMovesForSideToMove(workingPosition).filter((move) =>
      this.givesCheckmate(workingPosition, move),
    ).length;
  }

  private hasMateInOneCandidate(position: ImmutablePosition, color: Color): boolean {
    const workingPosition = this.positionWithColor(position, color);
    const cacheKey = `${workingPosition.sfen}:mate1:${color}`;
    const cached = this.mateInOneCache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }
    const result = this.listLegalMovesForSideToMove(workingPosition).some((move) =>
      this.givesCheckmate(workingPosition, move),
    );
    this.mateInOneCache.set(cacheKey, result);
    return result;
  }

  // TODO: 厳密なゼット、複数手の詰めろ、複数手の必至はここでは扱わない。
  // 現状は「合法手を1手進めた後の一手詰み」と「全合法応手後も残る一手詰み」だけを数える。
  private countThreatmateCandidates(position: ImmutablePosition, color: Color): number {
    const workingPosition = this.positionWithColor(position, color);
    return this.threatmateCandidateMoves(workingPosition, color, {
      dropOnly: false,
      maxMoves: MAX_THREATMATE_CANDIDATE_MOVES,
    }).filter((move) => {
      const next = workingPosition.clone();
      if (!next.doMove(move)) {
        return false;
      }
      return this.hasMateInOneCandidate(next, color);
    }).length;
  }

  private countForcedThreatmateCandidates(position: ImmutablePosition, color: Color): number {
    const workingPosition = this.positionWithColor(position, color);
    if (this.countHandPieces(workingPosition, color) > 4) {
      return 0;
    }
    return this.threatmateCandidateMoves(workingPosition, color, {
      dropOnly: false,
      maxMoves: MAX_FORCED_THREATMATE_CANDIDATE_MOVES,
    }).filter((move) => {
      const next = workingPosition.clone();
      if (!next.doMove(move) || !this.hasMateInOneCandidate(next, color)) {
        return false;
      }
      const replies = this.listLegalMovesForSideToMove(next);
      return (
        replies.length !== 0 &&
        replies.every((reply) => {
          const afterReply = next.clone();
          return afterReply.doMove(reply) && this.hasMateInOneCandidate(afterReply, color);
        })
      );
    }).length;
  }

  private threatmateCandidateMoves(
    position: ImmutablePosition,
    color: Color,
    options: { dropOnly: boolean; maxMoves: number },
  ): Move[] {
    const workingPosition = this.positionWithColor(position, color);
    const opponentKing = workingPosition.board.findKing(reverseColor(color));
    if (!opponentKing) {
      return [];
    }
    const targetZone = this.threatmateTargetZone(opponentKing);
    const moves = this.listLegalMovesForSideToMove(workingPosition).filter((move) => {
      if (options.dropOnly && !this.isHandDropMove(move)) {
        return false;
      }
      return !this.givesCheck(workingPosition, move) && targetZone.has(move.to.index);
    });
    return moves.slice(0, options.maxMoves);
  }

  private threatmateTargetZone(king: Square): Set<number> {
    return new Set(
      this.allSquares()
        .filter(
          (square) =>
            Math.abs(square.file - king.file) <= 2 && Math.abs(square.rank - king.rank) <= 2,
        )
        .map((square) => square.index),
    );
  }

  private isHandDropMove(move: Move): boolean {
    return !(move.from instanceof Square);
  }

  private givesCheck(position: ImmutablePosition, move: Move): boolean {
    const next = position.clone();
    if (!next.doMove(move)) {
      return false;
    }
    return next.board.isChecked(next.color);
  }

  private givesCheckmate(position: ImmutablePosition, move: Move): boolean {
    const next = position.clone();
    if (!next.doMove(move) || !next.board.isChecked(next.color)) {
      return false;
    }
    return this.listLegalMovesForSideToMove(next).length === 0;
  }

  private listLegalMoves(position: ImmutablePosition, color: Color): Move[] {
    return this.listLegalMovesForSideToMove(this.positionWithColor(position, color));
  }

  private listLegalMovesForSideToMove(position: ImmutablePosition): Move[] {
    const cached = this.legalMoveCache.get(position.sfen);
    if (cached) {
      return cached;
    }
    const moves: Move[] = [];
    const seen = new Set<string>();
    const addMove = (move: Move | null) => {
      if (!move) {
        return;
      }
      if (position.isValidMove(move) && !seen.has(move.usi)) {
        seen.add(move.usi);
        moves.push(move);
      }
      const promoted = move.withPromote();
      if (promoted.usi !== move.usi && position.isValidMove(promoted) && !seen.has(promoted.usi)) {
        seen.add(promoted.usi);
        moves.push(promoted);
      }
    };

    for (const from of position.board.listNonEmptySquares()) {
      const piece = position.board.at(from);
      if (piece?.color !== position.color) {
        continue;
      }
      for (const to of this.allSquares()) {
        addMove(position.createMove(from, to));
      }
    }
    for (const pieceType of handPieceTypes) {
      if (position.hand(position.color).count(pieceType) === 0) {
        continue;
      }
      for (const to of this.allSquares()) {
        addMove(position.createMove(pieceType, to));
      }
    }
    this.legalMoveCache.set(position.sfen, moves);
    return moves;
  }

  private countBattlefieldSquares(position: ImmutablePosition): number {
    return position.board.listNonEmptySquares().filter((square) => {
      const piece = position.board.at(square);
      return piece && position.board.hasPower(square, reverseColor(piece.color));
    }).length;
  }

  private detectCastleName(
    position: ImmutablePosition,
    color: Color,
    king: Square,
  ): string | undefined {
    const normalizedKing = this.normalizedSquare(king, color);
    const hasOwn = (file: number, rank: number, pieceTypes: PieceType[]) => {
      const square = this.denormalizedSquare(file, rank, color);
      const piece = position.board.at(square);
      return piece?.color === color && pieceTypes.includes(piece.type);
    };
    const hasDefender = (file: number, rank: number) =>
      hasOwn(file, rank, [PieceType.GOLD, PieceType.SILVER]);

    if (
      normalizedKing.file === 1 &&
      normalizedKing.rank >= 8 &&
      (hasOwn(1, 9, [PieceType.LANCE]) || hasDefender(2, 8) || hasDefender(2, 9))
    ) {
      return "穴熊";
    }
    if (
      normalizedKing.file >= 2 &&
      normalizedKing.file <= 3 &&
      normalizedKing.rank >= 8 &&
      (hasDefender(3, 8) || hasDefender(4, 8) || hasDefender(4, 9))
    ) {
      return "美濃囲い";
    }
    if (
      normalizedKing.file >= 2 &&
      normalizedKing.file <= 3 &&
      normalizedKing.rank === 7 &&
      (hasDefender(2, 8) || hasDefender(3, 8))
    ) {
      return "銀冠";
    }
    if (
      normalizedKing.file >= 7 &&
      normalizedKing.rank >= 8 &&
      (hasDefender(7, 8) || hasDefender(7, 7) || hasDefender(6, 7))
    ) {
      return "矢倉";
    }
    if (
      normalizedKing.file >= 7 &&
      normalizedKing.rank === 8 &&
      (hasDefender(6, 8) || hasDefender(7, 8))
    ) {
      return "舟囲い";
    }
    return undefined;
  }

  private countDefenderNetworkEdges(defenderSquares: Square[]): number {
    let edges = 0;
    for (let i = 0; i < defenderSquares.length; i++) {
      for (let j = i + 1; j < defenderSquares.length; j++) {
        if (this.distance(defenderSquares[i], defenderSquares[j]) <= 1) {
          edges += 1;
        }
      }
    }
    return edges;
  }

  private isDefenderPiece(pieceType: PieceType): boolean {
    return (
      pieceType === PieceType.GOLD ||
      pieceType === PieceType.SILVER ||
      unpromotedPieceType(pieceType) === PieceType.GOLD ||
      unpromotedPieceType(pieceType) === PieceType.SILVER
    );
  }

  private isPromoted(pieceType: PieceType): boolean {
    return (
      pieceType === PieceType.PROM_PAWN ||
      pieceType === PieceType.PROM_LANCE ||
      pieceType === PieceType.PROM_KNIGHT ||
      pieceType === PieceType.PROM_SILVER ||
      pieceType === PieceType.HORSE ||
      pieceType === PieceType.DRAGON
    );
  }

  private isEnemyCamp(square: Square, color: Color): boolean {
    return color === Color.BLACK ? square.rank <= 3 : square.rank >= 7;
  }

  private isCentralSquare(square: Square): boolean {
    return square.file >= 4 && square.file <= 6 && square.rank >= 4 && square.rank <= 6;
  }

  private distance(a: Square, b: Square): number {
    return Math.max(Math.abs(a.file - b.file), Math.abs(a.rank - b.rank));
  }

  private normalizedSquare(square: Square, color: Color): Square {
    return color === Color.BLACK ? square : new Square(10 - square.file, 10 - square.rank);
  }

  private denormalizedSquare(file: number, rank: number, color: Color): Square {
    return color === Color.BLACK ? new Square(file, rank) : new Square(10 - file, 10 - rank);
  }

  private buildEvidence(evidence: Array<string | undefined>): string {
    const filtered = evidence.filter((item): item is string => !!item);
    return filtered.length === 0 ? "" : `${filtered.join("")}`;
  }

  private allSquares(): Square[] {
    return BOARD_SQUARES;
  }

  private neighborsIncludingSelf(square: Square): Square[] {
    const squares: Square[] = [];
    for (let file = square.file - 1; file <= square.file + 1; file++) {
      for (let rank = square.rank - 1; rank <= square.rank + 1; rank++) {
        const current = new Square(file, rank);
        if (current.valid) {
          squares.push(current);
        }
      }
    }
    return squares;
  }
}

function toAdvantage(score: number): ThinkingGuideAdvantage {
  if (score >= 450) {
    return ThinkingGuideAdvantage.VERY_GOOD;
  }
  if (score >= 150) {
    return ThinkingGuideAdvantage.GOOD;
  }
  if (score <= -450) {
    return ThinkingGuideAdvantage.VERY_BAD;
  }
  if (score <= -150) {
    return ThinkingGuideAdvantage.BAD;
  }
  return ThinkingGuideAdvantage.EVEN;
}

function statusFromScore(score: number): ThinkingGuideSideStatus {
  if (score >= 450) {
    return "very-good";
  }
  if (score >= 120) {
    return "good";
  }
  if (score <= -450) {
    return "very-bad";
  }
  if (score <= -120) {
    return "bad";
  }
  return "neutral";
}

function signalLevelText(level: SafetySignalLevel): string {
  switch (level) {
    case "high":
      return "高い";
    case "medium":
      return "中";
    case "low":
      return "低い";
    case "unknown":
      return "不明";
  }
}

function escapeLevelText(level: EscapeSignalLevel): string {
  switch (level) {
    case "wide":
      return "広い";
    case "normal":
      return "普通";
    case "narrow":
      return "狭い";
    case "unknown":
      return "不明";
  }
}

function distanceLevelText(level: DistanceSignalLevel): string {
  switch (level) {
    case "far":
      return "遠い";
    case "normal":
      return "普通";
    case "near":
      return "近い";
    case "unknown":
      return "不明";
  }
}

function signalLevelScore(level: SafetySignalLevel): number {
  switch (level) {
    case "high":
      return 2;
    case "medium":
      return 1;
    case "low":
      return -1;
    case "unknown":
      return 0;
  }
}

function escapeLevelScore(level: EscapeSignalLevel): number {
  switch (level) {
    case "wide":
      return 2;
    case "normal":
      return 1;
    case "narrow":
      return -1;
    case "unknown":
      return 0;
  }
}

function distanceLevelScore(level: DistanceSignalLevel): number {
  switch (level) {
    case "far":
      return 2;
    case "normal":
      return 1;
    case "near":
      return -1;
    case "unknown":
      return 0;
  }
}

function dangerLevelPenalty(level: DangerSignalLevel): number {
  switch (level) {
    case "confirmed":
      return 4;
    case "likely":
      return 2;
    case "low":
    case "unknown":
      return 0;
  }
}

function phaseName(phase: ThinkingGuidePhase): string {
  return t.thinkingGuidePhases[phase];
}

function factorName(factor: ThinkingGuideFactor): string {
  return t.thinkingGuideFactors[factor];
}

function displayPieceName(pieceType: PieceType): string {
  switch (pieceType) {
    case PieceType.PAWN:
      return "歩";
    case PieceType.LANCE:
      return "香";
    case PieceType.KNIGHT:
      return "桂馬";
    case PieceType.SILVER:
      return "銀";
    case PieceType.GOLD:
      return "金";
    case PieceType.BISHOP:
      return "角";
    case PieceType.ROOK:
      return "飛車";
    case PieceType.PROM_PAWN:
      return "と金";
    case PieceType.PROM_LANCE:
      return "成香";
    case PieceType.PROM_KNIGHT:
      return "成桂";
    case PieceType.PROM_SILVER:
      return "成銀";
    case PieceType.HORSE:
      return "馬";
    case PieceType.DRAGON:
      return "龍";
    case PieceType.KING:
      return "玉";
  }
}

function detailText(factor: ThinkingGuideFactor, analysis: FactorAnalysis): string {
  switch (factor) {
    case ThinkingGuideFactor.MATERIAL:
      return t.thinkingGuideDetails.material(analysis.score, analysis.evidence);
    case ThinkingGuideFactor.ACTIVITY:
      return t.thinkingGuideDetails.activity(analysis.score, analysis.evidence);
    case ThinkingGuideFactor.SAFETY:
      return t.thinkingGuideDetails.safety(analysis.score, analysis.evidence);
    case ThinkingGuideFactor.SPEED:
      return t.thinkingGuideDetails.speed(analysis.score, analysis.evidence);
  }
}
