import { describe, expect, it } from "vitest";
import { InitialPositionSFEN, Position } from "tsshogi";
import {
  normalizeCandidateLines,
  normalizeThinkingGuideCandidates,
  ThinkingGuideEngineLine,
} from "@/renderer/helpers/thinking_guide_candidates";

describe("normalizeCandidateLines", () => {
  const initialPosition = () => {
    const position = new Position();
    position.resetBySFEN(InitialPositionSFEN.STANDARD);
    return position;
  };

  it("keeps MultiPV rank order and deduplicates by first move", () => {
    const position = initialPosition();
    const candidates = normalizeCandidateLines(position, [
      engineLine({ multiPV: 2, score: 90, usiPV: ["2g2f"] }),
      engineLine({ multiPV: 1, score: 120, usiPV: ["7g7f"] }),
      engineLine({ multiPV: 3, score: 100, usiPV: ["7g7f", "3c3d"] }),
    ]);

    expect(candidates.map((candidate) => candidate.moveUSI)).toEqual(["7g7f", "2g2f", "7g7f"]);
    expect(candidates.map((candidate) => candidate.rank)).toEqual([1, 2, 3]);
    expect(candidates[2].guidance.category).toBe("excluded");
    expect(candidates[2].advisorEvidence.exclusionReasons).toContain("duplicate-first-move");
  });

  it("classifies stale SFEN, empty PV, and illegal first moves as excluded", () => {
    const position = initialPosition();
    const candidates = normalizeCandidateLines(position, [
      engineLine({ position: "4k4/9/9/9/9/9/9/9/4K4 b - 1", score: 120, usiPV: ["7g7f"] }),
      engineLine({ score: 110 }),
      engineLine({ score: 100, usiPV: ["5a5b"] }),
    ]);

    expect(candidates.map((candidate) => candidate.guidance.category)).toEqual([
      "excluded",
      "excluded",
      "excluded",
    ]);
    expect(candidates[0].advisorEvidence.exclusionReasons).toContain("stale-position");
    expect(candidates[1].advisorEvidence.exclusionReasons).toContain("empty-pv");
    expect(candidates[2].advisorEvidence.exclusionReasons).toContain("illegal-move");
  });

  it("classifies score differences as recommended, caution, and excluded", () => {
    const position = initialPosition();
    const candidates = normalizeCandidateLines(position, [
      engineLine({ multiPV: 1, score: 1000, usiPV: ["7g7f"] }),
      engineLine({ multiPV: 2, score: 760, usiPV: ["2g2f"] }),
      engineLine({ multiPV: 3, score: 650, usiPV: ["6g6f"] }),
      engineLine({ multiPV: 4, score: 350, usiPV: ["1g1f"] }),
    ]);

    expect(candidates.map((candidate) => [candidate.moveUSI, candidate.guidance.category])).toEqual(
      [
        ["7g7f", "recommended"],
        ["2g2f", "recommended"],
        ["6g6f", "caution"],
        ["1g1f", "excluded"],
      ],
    );
    expect(candidates[3].advisorEvidence.exclusionReasons).toContain("large-score-drop");
  });

  it("classifies negative mate candidates as mistakes and omits them from the UI adapter", () => {
    const position = initialPosition();
    const lines = [
      engineLine({ multiPV: 1, score: 2000, usiPV: ["7g7f"] }),
      engineLine({ multiPV: 2, scoreMate: 5, usiPV: ["2g2f"] }),
      engineLine({ multiPV: 3, scoreMate: -3, usiPV: ["6g6f"] }),
    ];
    const candidates = normalizeCandidateLines(position, lines);
    const visibleCandidates = normalizeThinkingGuideCandidates(position, lines);

    expect(candidates.map((candidate) => [candidate.moveUSI, candidate.guidance.category])).toEqual(
      [
        ["7g7f", "excluded"],
        ["2g2f", "recommended"],
        ["6g6f", "mistake"],
      ],
    );
    expect(candidates[2].advisorEvidence.mateDanger).toBe(true);
    expect(visibleCandidates.map((candidate) => candidate.moveUSI)).toEqual(["2g2f"]);
  });

  it("keeps engine search evidence on CandidateLine", () => {
    const position = initialPosition();
    const candidates = normalizeCandidateLines(position, [
      engineLine({
        multiPV: 1,
        score: 120,
        lowerBound: true,
        usiPV: ["7g7f", "3c3d"],
        depth: 14,
        selectiveDepth: 21,
        nodes: 123456,
        hashfull: 789,
        nps: 4567,
      }),
    ]);

    expect(candidates[0].engineEvidence).toMatchObject({
      sourceLabel: "テストエンジン",
      multiPV: 1,
      score: 120,
      lowerBound: true,
      usiPV: ["7g7f", "3c3d"],
      depth: 14,
      selectiveDepth: 21,
      nodes: 123456,
      hashfull: 789,
      nps: 4567,
    });
    expect(candidates[0].teachingValue.labels).toEqual([]);
    expect(candidates[0].advisorEvidence.verificationStatus).toBe("unverified");
  });

  it("keeps tesuji labels empty for unverified candidates", () => {
    const position = positionBySFEN("4k4/9/9/9/9/9/9/9/4K4 b P 1");
    const candidates = normalizeCandidateLines(position, [
      engineLine({ position: position.sfen, multiPV: 1, score: 300, usiPV: ["P*5e"] }),
    ]);

    expect(candidates[0].teachingValue.labels).toEqual([]);
  });

  it("adds a pawn tesuji label only after verification evidence exists", () => {
    const position = positionBySFEN("4k4/9/9/9/9/9/9/9/4K4 b P 1");
    const lines = [
      engineLine({ position: position.sfen, multiPV: 1, score: 300, usiPV: ["P*5e"] }),
    ];
    const candidates = normalizeCandidateLines(position, lines, verifiedSet(position.sfen, lines, "P*5e"));
    const visibleCandidates = normalizeThinkingGuideCandidates(
      position,
      lines,
      verifiedSet(position.sfen, lines, "P*5e"),
    );

    expect(candidates[0].teachingValue.labels).toContain("pawn-tesuji");
    expect(visibleCandidates[0].tesujiLabels).toContain("歩の手筋");
  });

  it("adds king escape labels to verified safe king moves", () => {
    const position = positionBySFEN("4k4/9/9/9/9/9/9/9/4K4 b - 1");
    const lines = [
      engineLine({ position: position.sfen, multiPV: 1, score: 300, usiPV: ["5i5h"] }),
    ];
    const candidates = normalizeCandidateLines(
      position,
      lines,
      verifiedSet(position.sfen, lines, "5i5h"),
    );

    expect(candidates[0].teachingValue.labels).toContain("early-king-escape");
  });

  it("adds threat neutralization when a verified candidate reduces king pressure", () => {
    const position = positionBySFEN("4k4/9/9/9/9/9/9/4r4/4K4 b - 1");
    const lines = [
      engineLine({ position: position.sfen, multiPV: 1, score: 300, usiPV: ["5i5h"] }),
    ];
    const candidates = normalizeCandidateLines(
      position,
      lines,
      verifiedSet(position.sfen, lines, "5i5h"),
    );

    expect(candidates[0].teachingValue.labels).toContain("escape-route");
    expect(candidates[0].teachingValue.labels).toContain("threat-neutralization");
  });

  it("keeps P2 classification without verification evidence", () => {
    const position = initialPosition();
    const lines = [
      engineLine({ multiPV: 1, score: 300, usiPV: ["7g7f"] }),
      engineLine({ multiPV: 2, score: 120, usiPV: ["2g2f"] }),
    ];

    expect(
      normalizeCandidateLines(position, lines).map((candidate) => candidate.guidance.category),
    ).toEqual(["recommended", "recommended"]);
  });

  it("does not recommend candidates with a verified score drop", () => {
    const position = initialPosition();
    const lines = [engineLine({ multiPV: 1, score: 300, usiPV: ["7g7f"] })];
    const candidates = normalizeCandidateLines(position, lines, {
      sfen: position.sfen,
      initialMultiPV: lines,
      candidates: [
        {
          sfen: position.sfen,
          moveUSI: "7g7f",
          status: "partial",
          postMoveSearch: { score: 400 },
          opponentMultiPV: [{ score: 400, usiPV: ["3c3d"] }],
          mateSearch: { status: "timeout" },
          errors: [],
        },
      ],
    });

    expect(candidates[0].guidance.category).toBe("excluded");
    expect(candidates[0].advisorEvidence.exclusionReasons).toContain("verified-score-drop");
    expect(candidates[0].advisorEvidence.verificationStatus).toBe("partial");
    expect(candidates[0].teachingValue.labels).toEqual([]);
  });

  it("classifies candidates with verified post-move mate as mistakes", () => {
    const position = initialPosition();
    const lines = [engineLine({ multiPV: 1, score: 300, usiPV: ["7g7f"] })];
    const candidates = normalizeCandidateLines(position, lines, {
      sfen: position.sfen,
      initialMultiPV: lines,
      candidates: [
        {
          sfen: position.sfen,
          moveUSI: "7g7f",
          status: "verified",
          opponentMultiPV: [{ score: 120, usiPV: ["3c3d"] }],
          mateSearch: { status: "checkmate", ply: 5 },
          errors: [],
        },
      ],
    });

    expect(candidates[0].guidance.category).toBe("mistake");
    expect(candidates[0].advisorEvidence.mateDanger).toBe(true);
    expect(candidates[0].advisorEvidence.exclusionReasons).toContain("verified-mate-danger");
    expect(candidates[0].teachingValue.labels).toEqual([]);
  });

  function engineLine(line: ThinkingGuideEngineLine): ThinkingGuideEngineLine {
    return {
      sourceLabel: "テストエンジン",
      position: InitialPositionSFEN.STANDARD,
      depth: 10,
      ...line,
    };
  }

  function positionBySFEN(sfen: string): Position {
    const position = new Position();
    expect(position.resetBySFEN(sfen), sfen).toBe(true);
    return position;
  }

  function verifiedSet(sfen: string, lines: ThinkingGuideEngineLine[], moveUSI: string) {
    return {
      sfen,
      initialMultiPV: lines,
      candidates: [
        {
          sfen,
          moveUSI,
          status: "verified" as const,
          opponentMultiPV: [{ score: 120, usiPV: ["5a5b"] }],
          mateSearch: { status: "no-mate" as const },
          errors: [],
        },
      ],
    };
  }
});
