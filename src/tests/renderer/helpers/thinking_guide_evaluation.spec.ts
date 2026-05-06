import { describe, expect, it } from "vitest";
import { Position } from "tsshogi";
import {
  evaluateThinkingGuideCases,
  thinkingGuideEvaluationCases,
  thinkingGuideEvaluationLogsToJSONL,
} from "@/renderer/helpers/thinking_guide_evaluation";

describe("thinking guide P2 evaluation", () => {
  it("contains all fixed evaluation case kinds", () => {
    expect(thinkingGuideEvaluationCases.map((evaluationCase) => evaluationCase.kind)).toEqual([
      "攻めの手筋",
      "受けの手筋",
      "AI難解手",
      "人間らしい悪手",
    ]);
  });

  it("uses parseable SFENs and legal first candidate moves without stale or empty PV inputs", () => {
    for (const evaluationCase of thinkingGuideEvaluationCases) {
      const position = new Position();
      expect(position.resetBySFEN(evaluationCase.sfen), evaluationCase.id).toBe(true);
      for (const line of evaluationCase.initialMultiPV) {
        expect(line.position, evaluationCase.id).toBeUndefined();
        expect(line.usiPV?.length, evaluationCase.id).toBeGreaterThan(0);
        const moveUSI = line.usiPV?.[0];
        const move = moveUSI ? position.createMoveByUSI(moveUSI) : undefined;
        expect(move, `${evaluationCase.id}: ${moveUSI}`).toBeDefined();
        expect(move ? position.isValidMove(move) : false, `${evaluationCase.id}: ${moveUSI}`).toBe(
          true,
        );
      }
    }
  });

  it("classifies expected candidates and covers recommended, caution, excluded, and mistake", () => {
    const logs = evaluateThinkingGuideCases();
    const allCategories = new Set(
      logs.flatMap((log) => log.candidates.map((c) => c.finalCategory)),
    );

    for (const log of logs) {
      expect(log.finalClassification, log.caseId).toBe(log.expectedClassification);
      const expectedCandidate = log.candidates.find((c) => c.moveUSI === log.expected.moveUSI);
      expect(expectedCandidate?.finalCategory, log.caseId).toBe(log.expected.category);
    }
    expect(allCategories).toEqual(new Set(["recommended", "caution", "excluded", "mistake"]));
  });

  it("keeps dangerous and human-like bad moves out of recommendation slots", () => {
    const logs = evaluateThinkingGuideCases();
    const unsafeCandidates = logs
      .flatMap((log) => log.candidates.map((candidate) => ({ ...candidate, caseId: log.caseId })))
      .filter(
        (candidate) =>
          candidate.finalCategory === "excluded" ||
          candidate.finalCategory === "mistake" ||
          candidate.advisorEvidence.mateDanger,
      );

    expect(unsafeCandidates.length).toBeGreaterThan(0);
    for (const candidate of unsafeCandidates) {
      expect(candidate.finalCategory, `${candidate.caseId}: ${candidate.moveUSI}`).not.toBe(
        "recommended",
      );
    }
  });

  it("keeps expected candidate score differences within each case tolerance", () => {
    const logs = evaluateThinkingGuideCases();

    for (const log of logs) {
      const expectedCandidate = log.candidates.find((c) => c.moveUSI === log.expected.moveUSI);
      expect(expectedCandidate?.withinScoreTolerance, log.caseId).not.toBe(false);
    }
  });

  it("keeps reusable explanation evidence in the evaluation log", () => {
    const logs = evaluateThinkingGuideCases();

    for (const log of logs) {
      expect(new Set(log.fourFactorAnalysis.map((item) => item.factor))).toEqual(
        new Set(["material", "activity", "safety", "speed"]),
      );
      expect(
        log.fourFactorAnalysis.every((item) => item.detail.length > 0),
        log.caseId,
      ).toBe(true);
      expect(log.policy.advice.length, log.caseId).toBeGreaterThan(0);
      expect(log.candidates.length, log.caseId).toBeGreaterThan(0);
      for (const candidate of log.candidates) {
        expect(candidate.reason.length, `${log.caseId}: ${candidate.moveUSI}`).toBeGreaterThan(0);
        expect(
          candidate.engineEvidence.usiPV?.length,
          `${log.caseId}: ${candidate.moveUSI}`,
        ).toBeGreaterThan(0);
        expect(candidate.advisorEvidence.verificationStatus).toBe("unverified");
        expect(candidate.teachingValue.labels).toEqual([]);
      }
    }
  });

  it("serializes one JSONL row per case with required evaluation fields", () => {
    const logs = evaluateThinkingGuideCases();
    const jsonl = thinkingGuideEvaluationLogsToJSONL(logs);
    const rows = jsonl.split("\n").map((row) => JSON.parse(row));

    expect(rows).toHaveLength(thinkingGuideEvaluationCases.length);
    for (const row of rows) {
      expect(row.sfen).toBeTypeOf("string");
      expect(row.candidates.length).toBeGreaterThan(0);
      expect(row.initialMultiPV.length).toBeGreaterThan(0);
      expect(row.finalClassification).toBe(row.expectedClassification);
      expect(row.expected.moveUSI).toBeTypeOf("string");
    }
  });
});
