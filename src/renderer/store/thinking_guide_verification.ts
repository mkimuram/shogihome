import { ResearchSettings } from "@/common/settings/research.js";
import { MateSearchSettings } from "@/common/settings/mate.js";
import { MultiPV, USIEngine, USIEngineOptions, USIMultiPV } from "@/common/settings/usi.js";
import { USIInfoCommand, parseUSIPV } from "@/common/game/usi.js";
import {
  CandidateVerificationResult,
  CandidateVerificationResultSet,
  CandidateVerificationStatus,
  CandidateMateVerification,
  EngineEvidence,
  ThinkingGuideEngineLine,
  normalizeCandidateLines,
} from "@/renderer/helpers/thinking_guide_candidates.js";
import { USIPlayer } from "@/renderer/players/usi.js";
import { useAppSettings } from "./settings.js";
import { ImmutablePosition, ImmutableRecord, Move } from "tsshogi";

export type ThinkingGuideVerificationConfig = {
  maxCandidates: number;
  postMoveSearchMs: number;
  opponentMultiPV: number;
  mateSearchMs: number;
};

export const defaultThinkingGuideVerificationConfig: ThinkingGuideVerificationConfig = {
  maxCandidates: 3,
  postMoveSearchMs: 2000,
  opponentMultiPV: 3,
  mateSearchMs: 2000,
};

type ErrorCallback = (e: unknown) => void;

export class ThinkingGuideVerificationManager {
  private researchEngine?: USIPlayer;
  private mateEngine?: USIPlayer;
  private stopped = false;
  private currentMoveUSI?: string;
  private rawInfoByMove = new Map<string, ThinkingGuideEngineLine[]>();
  private onError: ErrorCallback = () => {
    /* noop */
  };

  on(event: "error", handler: ErrorCallback): this;
  on(event: string, handler: unknown): this {
    if (event === "error") {
      this.onError = handler as ErrorCallback;
    }
    return this;
  }

  async start(
    researchSettings: ResearchSettings,
    mateSearchSettings: MateSearchSettings,
    record: ImmutableRecord,
    initialMultiPV: ThinkingGuideEngineLine[],
    config: ThinkingGuideVerificationConfig = defaultThinkingGuideVerificationConfig,
  ): Promise<CandidateVerificationResultSet> {
    if (!researchSettings.usi) {
      throw new Error("ThinkingGuideVerificationManager#start: USIエンジンの設定は必須です。");
    }
    this.stopped = false;
    this.rawInfoByMove.clear();
    const position = record.position.clone();
    const candidates = normalizeCandidateLines(position, initialMultiPV)
      .filter(
        (candidate) =>
          candidate.move &&
          candidate.moveUSI &&
          (candidate.guidance.category === "recommended" ||
            candidate.guidance.category === "caution"),
      )
      .slice(0, config.maxCandidates);

    const appSettings = useAppSettings();
    this.researchEngine = new USIPlayer(
      configureMultiPV(researchSettings.usi, config.opponentMultiPV),
      { timeoutSeconds: appSettings.engineTimeoutSeconds },
      undefined,
      (infoPosition, engineName, info) => {
        if (this.currentMoveUSI) {
          this.collectRawInfo(this.currentMoveUSI, infoPosition, engineName, info);
        }
      },
    );
    if (mateSearchSettings.usi) {
      this.mateEngine = new USIPlayer(mateSearchSettings.usi, {
        timeoutSeconds: appSettings.engineTimeoutSeconds,
      });
    }

    try {
      await this.researchEngine.launch();
      await this.researchEngine.readyNewGame();
      if (this.mateEngine) {
        await this.mateEngine.launch();
        await this.mateEngine.readyNewGame();
      }

      const results: CandidateVerificationResult[] = [];
      for (const candidate of candidates) {
        if (this.stopped || !candidate.move || !candidate.moveUSI) {
          break;
        }
        results.push(
          await this.verifyCandidate(
            record,
            candidate.move,
            candidate.moveUSI,
            config,
            !!mateSearchSettings.usi,
          ),
        );
      }
      return {
        sfen: position.sfen,
        initialMultiPV,
        candidates: results,
      };
    } finally {
      this.close();
    }
  }

  close(): void {
    this.stopped = true;
    this.currentMoveUSI = undefined;
    this.researchEngine?.close().catch((e) => this.onError(e));
    this.mateEngine?.close().catch((e) => this.onError(e));
    this.researchEngine = undefined;
    this.mateEngine = undefined;
  }

  private async verifyCandidate(
    record: ImmutableRecord,
    move: Move,
    moveUSI: string,
    config: ThinkingGuideVerificationConfig,
    mateSearchEnabled: boolean,
  ): Promise<CandidateVerificationResult> {
    const errors: string[] = [];
    const positionAfterMove = record.position.clone();
    if (!positionAfterMove.doMove(move)) {
      return {
        sfen: record.position.sfen,
        moveUSI,
        status: "failed",
        opponentMultiPV: [],
        mateSearch: { status: "failed", error: "illegal candidate move" },
        errors: ["illegal candidate move"],
      };
    }
    const candidateUSI = appendUSIMove(record.usi, moveUSI);
    this.currentMoveUSI = moveUSI;
    try {
      await this.researchEngine?.startResearch(positionAfterMove, candidateUSI);
      await sleep(config.postMoveSearchMs);
      await this.researchEngine?.stop();
    } catch (e) {
      errors.push(String(e));
    } finally {
      this.currentMoveUSI = undefined;
    }

    const opponentMultiPV = latestMultiPV(this.rawInfoByMove.get(moveUSI) || []);
    const mateSearch = mateSearchEnabled
      ? await this.verifyMate(positionAfterMove, candidateUSI, config.mateSearchMs)
      : { status: "skipped" as const };
    if (mateSearch.status === "failed" && mateSearch.error) {
      errors.push(mateSearch.error);
    }
    return {
      sfen: positionAfterMove.sfen,
      moveUSI,
      status: verificationStatus(opponentMultiPV, mateSearch.status, errors),
      postMoveSearch: opponentMultiPV[0],
      opponentMultiPV,
      mateSearch,
      errors,
    };
  }

  private verifyMate(
    position: ImmutablePosition,
    usi: string,
    mateSearchMs: number,
  ): Promise<CandidateMateVerification> {
    if (!this.mateEngine) {
      return Promise.resolve({ status: "skipped" });
    }
    const maxSeconds = Math.max(1, Math.ceil(mateSearchMs / 1000));
    return new Promise((resolve) => {
      let settled = false;
      const finish = (result: CandidateMateVerification) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timeout);
        resolve(result);
      };
      const timeout = setTimeout(() => {
        finish({ status: "timeout" });
      }, mateSearchMs + 500);
      this.mateEngine
        ?.startMateSearch(position, usi, maxSeconds, {
          onCheckmate: (moves) => finish({ status: "checkmate", ply: moves.length, pv: moves }),
          onNotImplemented: () => finish({ status: "not-implemented" }),
          onTimeout: () => finish({ status: "timeout" }),
          onNoMate: () => finish({ status: "no-mate" }),
          onError: (e) => finish({ status: "failed", error: String(e) }),
        })
        .catch((e) => finish({ status: "failed", error: String(e) }));
    });
  }

  private collectRawInfo(
    moveUSI: string,
    position: ImmutablePosition,
    engineName: string,
    info: USIInfoCommand,
  ): void {
    const lines = this.rawInfoByMove.get(moveUSI) || [];
    lines.push({
      sourceLabel: engineName,
      position: position.sfen,
      multiPV: info.multipv,
      depth: info.depth,
      selectiveDepth: info.seldepth,
      timeMs: info.timeMs,
      nodes: info.nodes,
      hashfull: info.hashfullPerMill !== undefined ? info.hashfullPerMill / 1000 : undefined,
      nps: info.nps,
      score: info.scoreCP,
      scoreMate: info.scoreMate,
      lowerBound: info.lowerbound,
      upperBound: info.upperbound,
      pv: info.pv ? parseUSIPV(position, info.pv) : undefined,
      usiPV: info.pv,
    });
    this.rawInfoByMove.set(moveUSI, lines);
  }
}

function latestMultiPV(lines: ThinkingGuideEngineLine[]): EngineEvidence[] {
  const byMultiPV = new Map<number, ThinkingGuideEngineLine>();
  for (const line of lines) {
    byMultiPV.set(line.multiPV || 1, line);
  }
  return [...byMultiPV.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, line]) => ({
      sourceLabel: line.sourceLabel,
      sfen: line.position,
      multiPV: line.multiPV,
      score: line.score,
      scoreMate: line.scoreMate,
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
    }));
}

function verificationStatus(
  opponentMultiPV: EngineEvidence[],
  mateStatus: CandidateMateVerification["status"],
  errors: string[],
): CandidateVerificationStatus {
  if (errors.length !== 0 && opponentMultiPV.length === 0) {
    return "failed";
  }
  if (opponentMultiPV.length !== 0 && (mateStatus === "checkmate" || mateStatus === "no-mate")) {
    return "verified";
  }
  if (opponentMultiPV.length !== 0 || mateStatus !== "skipped") {
    return "partial";
  }
  return "failed";
}

function configureMultiPV(engine: USIEngine, multiPV: number): USIEngine {
  const options = { ...engine.options } as USIEngineOptions;
  const option = options[USIMultiPV] || options[MultiPV];
  if (option?.type === "spin") {
    options[option.name] = {
      ...option,
      value: multiPV,
    };
  }
  return { ...engine, options };
}

function appendUSIMove(usi: string, moveUSI: string): string {
  return `${usi}${usi.includes(" moves ") ? "" : " moves"} ${moveUSI}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
