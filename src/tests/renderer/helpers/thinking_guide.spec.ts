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
  });

  it("detects material advantage for the side to move", () => {
    const position = new Position();
    position.resetBySFEN("4k4/9/9/9/9/9/9/9/4K4 b L 1");
    const guide = new ThinkingGuideAnalyzer().analyze(new Record(position));

    expect(guide.items.find((item) => item.factor === ThinkingGuideFactor.MATERIAL)?.value).toBe(
      "有利",
    );
  });
});
