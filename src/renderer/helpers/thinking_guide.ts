import { t } from "@/common/i18n/index.js";
import {
  Color,
  ImmutablePosition,
  ImmutableRecord,
  PieceType,
  Square,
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

type FactorScores = Record<ThinkingGuideFactor, number>;

const pieceValues: Record<PieceType, number> = {
  [PieceType.PAWN]: 100,
  [PieceType.LANCE]: 300,
  [PieceType.KNIGHT]: 400,
  [PieceType.SILVER]: 500,
  [PieceType.GOLD]: 600,
  [PieceType.BISHOP]: 800,
  [PieceType.ROOK]: 1000,
  [PieceType.KING]: 0,
  [PieceType.PROM_PAWN]: 500,
  [PieceType.PROM_LANCE]: 500,
  [PieceType.PROM_KNIGHT]: 500,
  [PieceType.PROM_SILVER]: 600,
  [PieceType.HORSE]: 1200,
  [PieceType.DRAGON]: 1400,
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
  analyze(record: ImmutableRecord): ThinkingGuideData {
    const position = record.position;
    const color = position.color;
    const phase = this.detectPhase(record);
    const scores = this.analyzeFactors(position, color);
    const priorityMap = this.buildPriorityMap(phase);
    const items = [
      ThinkingGuideFactor.MATERIAL,
      ThinkingGuideFactor.ACTIVITY,
      ThinkingGuideFactor.SAFETY,
      ThinkingGuideFactor.SPEED,
    ].map((factor) => this.buildItem(factor, scores[factor], priorityMap[factor]));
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

    if (ply >= 80 || promotedCount >= 3 || handCount >= 12 || kingPressure >= 5) {
      return ThinkingGuidePhase.ENDGAME;
    }
    if (ply >= 25 || promotedCount >= 1 || handCount >= 4) {
      return ThinkingGuidePhase.MIDDLEGAME;
    }
    return ThinkingGuidePhase.OPENING;
  }

  private analyzeFactors(position: ImmutablePosition, color: Color): FactorScores {
    const opponent = reverseColor(color);
    return {
      [ThinkingGuideFactor.MATERIAL]: this.materialScore(position, color, opponent),
      [ThinkingGuideFactor.ACTIVITY]: this.activityScore(position, color, opponent),
      [ThinkingGuideFactor.SAFETY]:
        this.kingSafetyScore(position, color) - this.kingSafetyScore(position, opponent),
      [ThinkingGuideFactor.SPEED]: this.speedScore(position, color, opponent),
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

  private activityScore(position: ImmutablePosition, color: Color, opponent: Color): number {
    const opponentKing = position.board.findKing(opponent);
    let score = 0;
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (piece?.color !== color || piece.type === PieceType.KING) {
        continue;
      }
      if (this.isPromoted(piece.type)) {
        score += 120;
      }
      if (this.isEnemyCamp(square, color)) {
        score += 80;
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
        score += Math.max(0, 90 - this.distance(square, opponentKing) * 15);
      }
    }
    return score - this.activityScoreOneSide(position, opponent, color);
  }

  private activityScoreOneSide(position: ImmutablePosition, color: Color, opponent: Color): number {
    const opponentKing = position.board.findKing(opponent);
    let score = 0;
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (piece?.color !== color || piece.type === PieceType.KING) {
        continue;
      }
      if (this.isPromoted(piece.type)) {
        score += 120;
      }
      if (this.isEnemyCamp(square, color)) {
        score += 80;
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
        score += Math.max(0, 90 - this.distance(square, opponentKing) * 15);
      }
    }
    return score;
  }

  private kingSafetyScore(position: ImmutablePosition, color: Color): number {
    const king = position.board.findKing(color);
    if (!king) {
      return -1000;
    }
    const opponent = reverseColor(color);
    let score = 0;
    for (const square of position.board.listNonEmptySquares()) {
      const piece = position.board.at(square);
      if (piece?.color !== color) {
        continue;
      }
      const distance = this.distance(square, king);
      if (
        distance <= 2 &&
        (piece.type === PieceType.GOLD ||
          piece.type === PieceType.SILVER ||
          unpromotedPieceType(piece.type) === PieceType.GOLD ||
          unpromotedPieceType(piece.type) === PieceType.SILVER)
      ) {
        score += 90 - distance * 20;
      }
    }
    for (const square of this.neighborsIncludingSelf(king)) {
      if (position.board.hasPower(square, opponent)) {
        score -= square.equals(king) ? 180 : 45;
      }
    }
    return score;
  }

  private speedScore(position: ImmutablePosition, color: Color, opponent: Color): number {
    if (position.board.isChecked(color)) {
      return -300;
    }
    if (position.board.isChecked(opponent)) {
      return 260;
    }
    const opponentKing = position.board.findKing(opponent);
    if (!opponentKing) {
      return 0;
    }
    const attackers = this.neighborsIncludingSelf(opponentKing).filter((square) =>
      position.board.hasPower(square, color),
    ).length;
    return attackers * 45 + 30;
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
    score: number,
    priority: number,
  ): ThinkingGuideItem {
    const advantage = toAdvantage(score);
    return {
      factor,
      label: factorName(factor),
      priority,
      priorityClass: `priority-${priority}`,
      advantageClass: `advantage-${advantage}`,
      value: t.thinkingGuideAdvantage[advantage],
      detail: detailText(factor, score),
    };
  }

  private countHandPieces(position: ImmutablePosition, color: Color): number {
    return handPieceTypes.reduce(
      (sum, pieceType) => sum + position.hand(color).count(pieceType),
      0,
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

  private distance(a: Square, b: Square): number {
    return Math.max(Math.abs(a.file - b.file), Math.abs(a.rank - b.rank));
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

function detailText(factor: ThinkingGuideFactor, score: number): string {
  switch (factor) {
    case ThinkingGuideFactor.MATERIAL:
      return t.thinkingGuideDetails.material(score);
    case ThinkingGuideFactor.ACTIVITY:
      return t.thinkingGuideDetails.activity(score);
    case ThinkingGuideFactor.SAFETY:
      return t.thinkingGuideDetails.safety(score);
    case ThinkingGuideFactor.SPEED:
      return t.thinkingGuideDetails.speed(score);
  }
}
