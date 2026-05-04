import { describe, expect, it } from "vitest";
import { InitialPositionSFEN, Position, Record } from "tsshogi";
import {
  ThinkingGuideAnalyzer,
  ThinkingGuideFactor,
  ThinkingGuidePhase,
} from "@/renderer/helpers/thinking_guide";

describe("ThinkingGuideAnalyzer", () => {
  it("prioritizes king safety in the initial position", () => {
    const position = new Position();
    position.resetBySFEN(InitialPositionSFEN.STANDARD);
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));

    expect(guide.phase).toBe(ThinkingGuidePhase.OPENING);
    expect(guide.items.find((item) => item.factor === ThinkingGuideFactor.SAFETY)?.priority).toBe(
      1,
    );
    expect(guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED)?.value).toBe(
      "互角",
    );
    expect(guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED)?.detail).toContain(
      "王手候補だけでは速度優勢と断定しません",
    );
  });

  it("detects material advantage for the side to move", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/9/4K4 b L 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));

    expect(guide.items.find((item) => item.factor === ThinkingGuideFactor.MATERIAL)?.value).toBe(
      "有利",
    );
  });

  it("explains a captured pawn as one pawn advantage", () => {
    const position = new Position();
    position.resetBySFEN("lnsgkgsnl/1r5b1/pppp1pppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b P 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const detail = guide.items.find((item) => item.factor === ThinkingGuideFactor.MATERIAL)?.detail;

    expect(detail).toContain("歩1枚");
    expect(detail).not.toContain("歩2枚");
  });

  it("explains material trades with concrete pieces", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/9/4K4 b Rnl 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const detail = guide.items.find((item) => item.factor === ThinkingGuideFactor.MATERIAL)?.detail;

    expect(detail).toContain("交換");
    expect(detail).toContain("飛");
    expect(detail).toContain("桂");
    expect(detail).toContain("香");
  });

  it("explains a known castle shape and defender network", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/5GSK1/4G4 b - 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const detail = guide.items.find((item) => item.factor === ThinkingGuideFactor.SAFETY)?.detail;

    expect(detail).toContain("美濃囲い");
    expect(detail).toContain("金銀");
    expect(detail).toContain("守備駒の連結");
  });

  it("explains idle pieces and blocked rook lines", () => {
    const position = new Position();
    position.resetBySFEN(InitialPositionSFEN.STANDARD);
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const detail = guide.items.find((item) => item.factor === ThinkingGuideFactor.ACTIVITY)?.detail;

    expect(detail).toContain("桂馬");
    expect(detail).toContain("飛車道");
    expect(detail).toContain("攻めの働き");
    expect(detail).toContain("守りの働き");
    expect(detail).toContain("第三の働き");
  });

  it("explains useful hand drops as piece activity", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/9/4K4 b R 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const detail = guide.items.find((item) => item.factor === ThinkingGuideFactor.ACTIVITY)?.detail;

    expect(detail).toContain("持ち駒の飛車");
    expect(detail).toContain("相手玉周辺へ打てる余地");
    expect(detail).toContain("打ち込み余地");
  });

  it("detects middlegame when pieces are already in contact", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/4p4/4P4/9/9/9/4K4 b - 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));

    expect(guide.phase).toBe(ThinkingGuidePhase.MIDDLEGAME);
  });

  it("treats being in check as a speed disadvantage", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/9/4K3r b - 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));

    expect(guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED)?.value).toBe(
      "大幅不利",
    );
    expect(guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED)?.detail).toContain(
      "王手を解消",
    );
  });

  it("uses USI mate score as confirmed speed information", () => {
    const position = new Position();
    position.resetBySFEN(InitialPositionSFEN.STANDARD);
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position), {
      engineLines: [{ sourceLabel: "テストエンジン", depth: 12, scoreMate: 5 }],
    });
    const speed = guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED);

    expect(speed?.value).toBe("大幅有利");
    expect(speed?.detail).toContain("テストエンジン");
    expect(speed?.detail).toContain("5手詰み");
    expect(speed?.detail).not.toContain("詰み探索結果は未接続");
  });

  it("uses persisted go mate no-mate result as connected speed information", () => {
    const position = new Position();
    position.resetBySFEN(InitialPositionSFEN.STANDARD);
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position), {
      engineLines: [{ sourceLabel: "思考ガイド詰み探索", noMate: true }],
    });
    const detail = guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED)?.detail;

    expect(detail).toContain("思考ガイド詰み探索");
    expect(detail).toContain("詰みは見つかっていません");
    expect(detail).toContain("USI解析は接続済み");
    expect(detail).not.toContain("USI解析が未接続");
  });

  it("explains engine evaluation and PV first move without deciding only by score", () => {
    const position = new Position();
    position.resetBySFEN(InitialPositionSFEN.STANDARD);
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position), {
      engineLines: [{ sourceLabel: "テストエンジン", depth: 10, score: 320, usiPV: ["7g7f"] }],
    });
    const detail = guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED)?.detail;

    expect(detail).toContain("評価値は手番側から見て320");
    expect(detail).toContain("読み筋の初手");
    expect(detail).toContain("評価値だけで速度を決めず");
    expect(detail).toContain("USI解析は接続済み");
    expect(detail).not.toContain("USI解析が未接続");
    expect(detail).not.toContain("詰み探索結果は未接続");
  });
});
