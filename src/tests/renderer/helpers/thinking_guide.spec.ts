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
    const material = guide.items.find((item) => item.factor === ThinkingGuideFactor.MATERIAL);
    const detail = material?.detail;
    const trade = material?.comparisons.find((comparison) => comparison.id === "trade");
    const hand = material?.comparisons.find((comparison) => comparison.id === "hand");

    expect(detail).toContain("歩1枚");
    expect(detail).not.toContain("歩2枚");
    expect(trade?.self.text).toContain("歩1枚得");
    expect(trade?.opponent.text).toContain("歩1枚損");
    expect(hand?.self.text).toContain("持ち歩");
    expect(hand?.opponent.text).toBe("-");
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

  it("keeps promoted pieces out of the piece-trade row", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/4+R4/9/9/9/4K4 b - 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const material = guide.items.find((item) => item.factor === ThinkingGuideFactor.MATERIAL);
    const trade = material?.comparisons.find((comparison) => comparison.id === "trade");
    const promoted = material?.comparisons.find((comparison) => comparison.id === "promoted");

    expect(trade?.self.text).not.toContain("龍");
    expect(promoted?.self.text).toContain("龍");
  });

  it("explains a known castle shape and defender network", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/5GSK1/4G4 b - 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const safety = guide.items.find((item) => item.factor === ThinkingGuideFactor.SAFETY);
    const detail = safety?.detail;
    const castle = safety?.comparisons.find((comparison) => comparison.id === "castle-name");
    const network = safety?.comparisons.find((comparison) => comparison.id === "network");

    expect(detail).toContain("美濃囲い");
    expect(detail).toContain("金銀");
    expect(detail).toContain("守備駒の連結");
    expect(castle?.self.text).toBe("美濃囲い");
    expect(network?.self.text).toContain("本");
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
    const activity = guide.items.find((item) => item.factor === ThinkingGuideFactor.ACTIVITY);
    const detail = activity?.detail;
    const drop = activity?.comparisons.find((comparison) => comparison.id === "drop");

    expect(detail).toContain("持ち駒の飛車");
    expect(detail).toContain("相手玉周辺へ打てる余地");
    expect(detail).toContain("打ち込み余地");
    expect(drop?.self.text).toContain("飛");
    expect(drop?.self.text).toContain("打ち込み");
  });

  it("detects king diagonal line weakness in activity comparisons", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/6b2/9/4K4 b - 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const activity = guide.items.find((item) => item.factor === ThinkingGuideFactor.ACTIVITY);
    const line = activity?.comparisons.find((comparison) => comparison.id === "line");

    expect(line?.self.text).toContain("こびん");
    expect(line?.self.status).toBe("very-bad");
  });

  it("detects knight attacks around the king in line weaknesses", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/4n4/9/4K4 b - 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const activity = guide.items.find((item) => item.factor === ThinkingGuideFactor.ACTIVITY);
    const line = activity?.comparisons.find((comparison) => comparison.id === "line");

    expect(line?.self.text).toContain("相手桂");
    expect(line?.self.text).toContain("玉周辺");
  });

  it("explains when a major-piece line can be blocked by a pawn drop", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/9/r3K4 b P 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const activity = guide.items.find((item) => item.factor === ThinkingGuideFactor.ACTIVITY);
    const line = activity?.comparisons.find((comparison) => comparison.id === "line");

    expect(line?.self.text).toContain("大駒");
    expect(line?.self.text).toContain("歩で止められる");
  });

  it("explains open major-piece lines toward the opponent king", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/4R4/9/9/9/4K4 b - 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const activity = guide.items.find((item) => item.factor === ThinkingGuideFactor.ACTIVITY);
    const line = activity?.comparisons.find((comparison) => comparison.id === "line");

    expect(line?.self.text).toContain("飛車");
    expect(line?.self.text).toContain("相手玉周辺");
    expect(line?.self.status).toBe("good");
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

  it("summarizes attack continuity by attacking piece count", () => {
    const position = new Position();
    position.resetBySFEN(InitialPositionSFEN.STANDARD);
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const speed = guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED);
    const continuity = speed?.comparisons.find(
      (comparison) => comparison.id === "attack-continuity",
    );

    expect(continuity?.self.text).toContain("攻めれていない");
  });

  it("includes hand-drop checks in attack continuity", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/9/4K4 b R 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const speed = guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED);
    const continuity = speed?.comparisons.find(
      (comparison) => comparison.id === "attack-continuity",
    );

    expect(continuity?.self.text).toContain("持ち駒の王手");
    expect(speed?.detail).toContain("持ち駒投入後の攻め");
  });

  it("detects legal threatmate candidates before calling speed decisive", () => {
    const position = new Position();
    position.resetBySFEN("3sks3/9/4+P4/9/7+B1/9/9/9/9 b S2rb4gs4n4l17p 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const speed = guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED);
    const kingState = speed?.comparisons.find((comparison) => comparison.id === "king-state");

    expect(kingState?.opponent.text).toContain("詰めろ候補");
    expect(speed?.detail).toContain("放置すると一手詰み");
  });

  it("detects one-ply forced threatmate candidates", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/9/4K4 b RG 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const speed = guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED);
    const kingState = speed?.comparisons.find((comparison) => comparison.id === "king-state");

    expect(speed?.value).toBe("大幅有利");
    expect(kingState?.opponent.text).toContain("一手必至候補");
    expect(speed?.detail).toContain("どの応手にも一手詰みが残る");
  });

  it("describes low immediate king danger without claiming zett", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/9/4K4 b R 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
    const speed = guide.items.find((item) => item.factor === ThinkingGuideFactor.SPEED);
    const kingState = speed?.comparisons.find((comparison) => comparison.id === "king-state");

    expect(kingState?.self.text).toContain("王手候補はなく");
    expect(kingState?.self.text).toContain("一手詰めろもかかりにくい");
    expect(kingState?.self.text).not.toContain("ゼット");
    expect(kingState?.self.text).not.toContain("短い確認");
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

  it("keeps practical baseline positions explainable for later tuning", () => {
    const positions = [
      {
        name: "initial position",
        sfen: InitialPositionSFEN.STANDARD,
        expectedPhase: ThinkingGuidePhase.OPENING,
        factor: ThinkingGuideFactor.SAFETY,
        expectedValue: "互角",
        expectedDetail: "自玉の囲い名はまだ明確ではありません",
      },
      {
        name: "completed mino-like castle",
        sfen: "4k4/9/9/9/9/9/9/5GSK1/4G4 b - 1",
        expectedPhase: ThinkingGuidePhase.OPENING,
        factor: ThinkingGuideFactor.SAFETY,
        expectedValue: "有利",
        expectedDetail: "美濃囲い",
      },
      {
        name: "material lead but own king is in check",
        sfen: "4k4/9/9/9/9/9/9/9/4K3r b RB 1",
        expectedPhase: ThinkingGuidePhase.ENDGAME,
        factor: ThinkingGuideFactor.SPEED,
        expectedValue: "大幅不利",
        expectedDetail: "王手を解消",
      },
    ];

    for (const sample of positions) {
      const position = new Position();
      position.resetBySFEN(sample.sfen);
      const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));
      const item = guide.items.find((candidate) => candidate.factor === sample.factor);

      expect(guide.phase, sample.name).toBe(sample.expectedPhase);
      expect(item?.value, sample.name).toBe(sample.expectedValue);
      expect(item?.detail, sample.name).toContain(sample.expectedDetail);
      expect(item?.comparisons.length, sample.name).toBeGreaterThan(0);
    }
  });
});
