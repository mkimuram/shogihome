import api, { API } from "@/renderer/ipc/api.js";
import { ThinkingGuideVerificationManager } from "@/renderer/store/thinking_guide_verification.js";
import { onUSIInfo, onUSINoMate, onUSICheckmate } from "@/renderer/players/usi.js";
import { researchSettings } from "@/tests/mock/research.js";
import { mateSearchSettings } from "@/tests/mock/mate.js";
import { testUSIEngine } from "@/tests/mock/usi.js";
import { Mocked } from "vitest";
import { Record } from "tsshogi";

vi.mock("@/renderer/ipc/api.js");

const mockAPI = api as Mocked<API>;

describe("ThinkingGuideVerificationManager", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("runs post-move search, collects opponent MultiPV, and stores no-mate evidence", async () => {
    vi.useFakeTimers();
    mockAPI.usiLaunch.mockResolvedValueOnce(101);
    mockAPI.usiLaunch.mockResolvedValueOnce(102);
    mockAPI.usiGoInfinite.mockResolvedValue();
    mockAPI.usiStop.mockResolvedValue();
    mockAPI.usiGoMate.mockResolvedValue();
    mockAPI.usiQuit.mockResolvedValue();
    const record = new Record();
    const initialMultiPV = [
      { position: record.position.sfen, multiPV: 1, score: 120, usiPV: ["7g7f"] },
    ];
    const manager = new ThinkingGuideVerificationManager();

    const promise = manager.start(researchSettings, mateSearchSettings, record, initialMultiPV, {
      maxCandidates: 1,
      postMoveSearchMs: 100,
      opponentMultiPV: 3,
      mateSearchMs: 100,
    });
    await vi.waitFor(() => expect(mockAPI.usiGoInfinite).toBeCalledTimes(1));
    expect(mockAPI.usiGoInfinite).toBeCalledWith(101, "position startpos moves 7g7f");
    onUSIInfo(101, "position startpos moves 7g7f", {
      multipv: 1,
      depth: 8,
      scoreCP: -80,
      pv: ["3c3d"],
    });
    onUSIInfo(101, "position startpos moves 7g7f", {
      multipv: 2,
      depth: 8,
      scoreCP: -140,
      pv: ["8c8d"],
    });
    await vi.advanceTimersByTimeAsync(100);
    expect(mockAPI.usiStop).toBeCalledWith(101);
    await vi.waitFor(() => expect(mockAPI.usiGoMate).toBeCalledTimes(1));
    onUSINoMate(102, "position startpos moves 7g7f");

    const result = await promise;
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]).toMatchObject({
      moveUSI: "7g7f",
      status: "verified",
      mateSearch: { status: "no-mate" },
    });
    expect(result.candidates[0].opponentMultiPV.map((line) => line.usiPV?.[0])).toEqual([
      "3c3d",
      "8c8d",
    ]);
  });

  it("marks candidates with post-move checkmate evidence", async () => {
    vi.useFakeTimers();
    mockAPI.usiLaunch.mockResolvedValueOnce(101);
    mockAPI.usiLaunch.mockResolvedValueOnce(102);
    mockAPI.usiGoInfinite.mockResolvedValue();
    mockAPI.usiStop.mockResolvedValue();
    mockAPI.usiGoMate.mockResolvedValue();
    mockAPI.usiQuit.mockResolvedValue();
    const record = new Record();
    const manager = new ThinkingGuideVerificationManager();

    const promise = manager.start(
      researchSettings,
      mateSearchSettings,
      record,
      [{ position: record.position.sfen, multiPV: 1, score: 120, usiPV: ["7g7f"] }],
      {
        maxCandidates: 1,
        postMoveSearchMs: 100,
        opponentMultiPV: 3,
        mateSearchMs: 100,
      },
    );
    await vi.waitFor(() => expect(mockAPI.usiGoInfinite).toBeCalledTimes(1));
    onUSIInfo(101, "position startpos moves 7g7f", {
      multipv: 1,
      depth: 8,
      scoreCP: 300,
      pv: ["3c3d"],
    });
    await vi.advanceTimersByTimeAsync(100);
    await vi.waitFor(() => expect(mockAPI.usiGoMate).toBeCalledTimes(1));
    onUSICheckmate(102, "position startpos moves 7g7f", ["3c3d"]);

    const result = await promise;
    expect(result.candidates[0].status).toBe("verified");
    expect(result.candidates[0].mateSearch).toMatchObject({ status: "checkmate", ply: 1 });
  });

  it("sets MultiPV option for opponent reply collection when the engine supports it", async () => {
    vi.useFakeTimers();
    mockAPI.usiLaunch.mockResolvedValueOnce(101);
    mockAPI.usiLaunch.mockResolvedValueOnce(102);
    mockAPI.usiGoInfinite.mockResolvedValue();
    mockAPI.usiStop.mockResolvedValue();
    mockAPI.usiGoMate.mockResolvedValue();
    mockAPI.usiQuit.mockResolvedValue();
    const record = new Record();
    const manager = new ThinkingGuideVerificationManager();
    const settings = {
      ...researchSettings,
      usi: {
        ...testUSIEngine,
        options: {
          MultiPV: {
            name: "MultiPV",
            order: 1,
            type: "spin" as const,
            default: 1,
            value: 1,
          },
        },
      },
    };

    const promise = manager.start(
      settings,
      mateSearchSettings,
      record,
      [{ position: record.position.sfen, multiPV: 1, score: 120, usiPV: ["7g7f"] }],
      {
        maxCandidates: 1,
        postMoveSearchMs: 100,
        opponentMultiPV: 3,
        mateSearchMs: 100,
      },
    );
    await vi.waitFor(() => expect(mockAPI.usiGoInfinite).toBeCalledTimes(1));
    await vi.advanceTimersByTimeAsync(100);
    await vi.waitFor(() => expect(mockAPI.usiGoMate).toBeCalledTimes(1));
    onUSINoMate(102, "position startpos moves 7g7f");
    await promise;

    expect(mockAPI.usiLaunch.mock.calls[0][0].options.MultiPV).toMatchObject({ value: 3 });
  });
});
