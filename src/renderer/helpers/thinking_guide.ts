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

export type ThinkingGuideItem = {
  factor: ThinkingGuideFactor;
  label: string;
  priority: number;
  priorityClass: string;
  advantageClass: string;
  value: string;
  detail: string;
};

export type ThinkingGuideData = {
  phase: ThinkingGuidePhase;
  phaseName: string;
  items: ThinkingGuideItem[];
  advice: string;
};

export type ThinkingGuideEngineLine = {
  sourceLabel?: string;
  depth?: number;
  nodes?: number;
  score?: number;
  scoreMate?: number;
  noMate?: boolean;
  lowerBound?: boolean;
  upperBound?: boolean;
  pv?: Move[];
  usiPV?: string[];
};

export type ThinkingGuideContext = {
  engineLines?: ThinkingGuideEngineLine[];
};

type FactorAnalysis = {
  score: number;
  evidence: string;
};
type FactorAnalyses = Record<ThinkingGuideFactor, FactorAnalysis>;
type CastleInfo = {
  name?: string;
  defenderCount: number;
  horseCount: number;
  escapeCount: number;
  enemyPressure: number;
  depth: number;
  networkEdges: number;
};
type ActivityInfo = {
  attack: number;
  defense: number;
  third: number;
  promotedCount: number;
  opponentKingPressure: number;
  handDropAttackTargets: number;
  handDropDefenseTargets: number;
  handDropThirdTargets: number;
  handDropAttackPieces: string[];
  handDropDefensePieces: string[];
  idleKnights: string[];
  rookLine?: string;
  bishopLine?: string;
};
type SpeedInfo = {
  ownChecked: boolean;
  opponentChecked: boolean;
  ownCheckCandidates: number;
  opponentCheckCandidates: number;
  ownMateInOneCandidates: number;
  opponentMateInOneCandidates: number;
  ownEscapeCount: number;
  opponentEscapeCount: number;
  ownKingPressure: number;
  opponentKingPressure: number;
  forcingCheckCandidates: number;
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

export class ThinkingGuideAnalyzer {
  analyze(record: ImmutableRecord, context: ThinkingGuideContext = {}): ThinkingGuideData {
    const position = record.position;
    const color = position.color;
    const phase = this.detectPhase(record);
    const analyses = this.analyzeFactors(position, color, context);
    const priorityMap = this.buildPriorityMap(phase);
    const items = [
      ThinkingGuideFactor.MATERIAL,
      ThinkingGuideFactor.ACTIVITY,
      ThinkingGuideFactor.SAFETY,
      ThinkingGuideFactor.SPEED,
    ].map((factor) => this.buildItem(factor, analyses[factor], priorityMap[factor]));
    const primary = items.reduce((a, b) => (a.priority < b.priority ? a : b));
    return {
      phase,
      phaseName: phaseName(phase),
      items,
      advice: t.thinkingGuideAdvice(phaseName(phase), primary.label, primary.value),
    };
  }

  private detectPhase(record: ImmutableRecord): ThinkingGuidePhase {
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

    if (
      ply >= 80 ||
      promotedCount >= 3 ||
      handCount >= 12 ||
      kingPressure >= 5 ||
      checkCandidateCount >= 5
    ) {
      return ThinkingGuidePhase.ENDGAME;
    }
    if (ply >= 25 || promotedCount >= 1 || handCount >= 4 || collisionCount >= 2) {
      return ThinkingGuidePhase.MIDDLEGAME;
    }
    return ThinkingGuidePhase.OPENING;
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
    return {
      score,
      evidence: this.buildEvidence([this.materialTradeText(position, color, opponent)]),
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
    };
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
      PieceType.DRAGON,
      PieceType.ROOK,
      PieceType.HORSE,
      PieceType.BISHOP,
      PieceType.GOLD,
      PieceType.PROM_PAWN,
      PieceType.PROM_LANCE,
      PieceType.PROM_KNIGHT,
      PieceType.PROM_SILVER,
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

  private activityInfo(position: ImmutablePosition, color: Color, opponent: Color): ActivityInfo {
    const opponentKing = position.board.findKing(opponent);
    const ownKing = position.board.findKing(color);
    let attack = 0;
    let defense = 0;
    let third = 0;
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
        attack += Math.max(0, 90 - this.distance(square, opponentKing) * 15);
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
      promotedCount,
      opponentKingPressure,
      handDropAttackTargets: handDrops.attackTargets,
      handDropDefenseTargets: handDrops.defenseTargets,
      handDropThirdTargets: handDrops.thirdTargets,
      handDropAttackPieces: handDrops.attackPieces,
      handDropDefensePieces: handDrops.defensePieces,
      idleKnights: this.idleKnightTexts(position, color),
      rookLine: this.rookBlockText(position, color),
      bishopLine: this.bishopLineText(position, color),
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
      info.enemyPressure * 55
    );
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
    return {
      name: this.detectCastleName(position, color, king),
      defenderCount,
      horseCount,
      escapeCount: this.countKingEscapes(position, color),
      enemyPressure: this.neighborsIncludingSelf(king).filter((square) =>
        position.board.hasPower(square, opponent),
      ).length,
      depth: this.normalizedSquare(king, color).rank,
      networkEdges: this.countDefenderNetworkEdges(defenderSquares),
    };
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
    const attackPressure = info.opponentKingPressure * 12 - info.ownKingPressure * 14;
    const escapePressure =
      (Math.max(0, 2 - info.opponentEscapeCount) - Math.max(0, 2 - info.ownEscapeCount)) * 35;
    const forcingChecks = info.forcingCheckCandidates * 25;
    const checkCandidateDiff =
      Math.max(-3, Math.min(3, info.ownCheckCandidates - info.opponentCheckCandidates)) * 12;
    const enginePVBonus = info.engine?.firstMoveGivesCheck ? 60 : 0;
    return attackPressure + escapePressure + forcingChecks + checkCandidateDiff + enginePVBonus;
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
    if (
      info.ownMateInOneCandidates === 0 &&
      info.opponentMateInOneCandidates === 0 &&
      info.engine?.scoreMate === undefined
    ) {
      evidence.push(
        info.engine
          ? "USI解析は接続済みですが、短手数の詰みはまだ確認できていません。王手候補だけでは速度優勢と断定しません。"
          : "USI解析が未接続なので、王手候補だけでは速度優勢と断定しません。",
      );
    }
    if (info.opponentCheckCandidates >= 2 && info.ownEscapeCount <= 1) {
      evidence.push("自玉は王手候補が多く逃げ道も少ないため、受けを確認したい形です。");
    } else if (
      info.opponentCheckCandidates === 0 &&
      info.ownEscapeCount >= 2 &&
      info.ownKingPressure <= 1
    ) {
      evidence.push("短い確認では自玉はかなり安全で、相手玉への詰めろ作りを考えやすい形です。");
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
      ownEscapeCount: this.countKingEscapes(position, color),
      opponentEscapeCount: this.countKingEscapes(position, opponent),
      ownKingPressure: this.kingPressure(position, color),
      opponentKingPressure: this.kingPressure(position, opponent),
      forcingCheckCandidates: this.countForcingCheckCandidates(position, color),
      engine: this.engineSpeedInfo(position, context),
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
    const attackPieces: string[] = [];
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
      attackPieces,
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

  private countMateInOneCandidates(position: ImmutablePosition, color: Color): number {
    const workingPosition = this.positionWithColor(position, color);
    return this.listLegalMovesForSideToMove(workingPosition).filter((move) =>
      this.givesCheckmate(workingPosition, move),
    ).length;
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
    const squares: Square[] = [];
    for (let file = 1; file <= 9; file++) {
      for (let rank = 1; rank <= 9; rank++) {
        squares.push(new Square(file, rank));
      }
    }
    return squares;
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
