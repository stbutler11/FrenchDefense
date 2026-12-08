import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  FileUp,
  FlipVertical2,
  Info,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { analyzeGamePgnAsync, SAMPLE_PGN_GAMES } from '../chess/analyzer';
import { formatEval } from '../chess/engine';
import type {
  AnalyzedGame,
  AnalyzedPly,
  BoardArrow,
  CandidateMoveOption,
  MoveClassification,
} from '../chess/types';
import { BoardTheme, ChessBoard } from './ChessBoard';
import { EvalBar } from './EvalBar';

interface GameAnalyzerProps {
  boardTheme: BoardTheme;
  openImportSignal: number;
}

function classificationVisuals(cls: MoveClassification): {
  label: string;
  textClass: string;
  bgClass: string;
  Icon: React.FC<{ className?: string }>;
} {
  switch (cls) {
    case 'Book':
      return {
        label: 'Book',
        textClass: 'text-[#1B4332]',
        bgClass: 'bg-[#1B4332]/10 border-[#1B4332]/20',
        Icon: BookOpen,
      };
    case 'Best':
      return {
        label: 'Best',
        textClass: 'text-emerald-800',
        bgClass: 'bg-emerald-50 border-emerald-200',
        Icon: CheckCircle2,
      };
    case 'Excellent':
      return {
        label: 'Excellent',
        textClass: 'text-emerald-700',
        bgClass: 'bg-emerald-50/70 border-emerald-200',
        Icon: CheckCircle2,
      };
    case 'Good':
      return {
        label: 'Good',
        textClass: 'text-sky-800',
        bgClass: 'bg-sky-50 border-sky-200',
        Icon: Info,
      };
    case 'Inaccuracy':
      return {
        label: 'Inaccuracy',
        textClass: 'text-amber-800',
        bgClass: 'bg-amber-50 border-amber-200',
        Icon: AlertTriangle,
      };
    case 'Mistake':
      return {
        label: 'Mistake',
        textClass: 'text-orange-800',
        bgClass: 'bg-orange-50 border-orange-200',
        Icon: AlertTriangle,
      };
    case 'Blunder':
      return {
        label: 'Blunder',
        textClass: 'text-red-800',
        bgClass: 'bg-red-50 border-red-200',
        Icon: XCircle,
      };
  }
}

export const GameAnalyzer: React.FC<GameAnalyzerProps> = ({
  boardTheme,
  openImportSignal,
}) => {
  const [pgnInput, setPgnInput] = useState<string>(SAMPLE_PGN_GAMES[1].pgn);
  const [showImportPanel, setShowImportPanel] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analyzedGame, setAnalyzedGame] = useState<AnalyzedGame | null>(null);
  const [selectedPlyIndex, setSelectedPlyIndex] = useState<number>(0); // 0-based into analyzedGame.plies, or -1 for start
  const [orientation, setOrientation] = useState<'w' | 'b'>('b');

  // Previewing a candidate alternative option on the board
  const [previewOption, setPreviewOption] = useState<{
    option: CandidateMoveOption;
    step: number;
  } | null>(null);

  // Open import panel when user clicks header CTA "Import PGN"
  useEffect(() => {
    if (openImportSignal > 0) {
      setShowImportPanel(true);
    }
  }, [openImportSignal]);

  // Run initial sample game analysis on first mount so the workspace opens populated & immediately usable
  useEffect(() => {
    let cancelled = false;
    const runInitial = async () => {
      setIsAnalyzing(true);
      try {
        const result = await analyzeGamePgnAsync(SAMPLE_PGN_GAMES[1].pgn, 2, (done, total) => {
          if (!cancelled) setProgress({ done, total });
        });
        if (!cancelled) {
          setAnalyzedGame(result);
          // Jump to first non-book turning point so learner immediately sees candidate options
          const firstInteresting = result.plies.findIndex(
            (p) => !p.isBook && p.cpLoss >= 20
          );
          setSelectedPlyIndex(
            firstInteresting !== -1
              ? firstInteresting
              : Math.min(8, result.plies.length - 1)
          );
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to analyze game.');
        }
      } finally {
        if (!cancelled) setIsAnalyzing(false);
      }
    };
    runInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAnalyzeSubmit = async (e?: React.FormEvent, overridePgn?: string) => {
    if (e) e.preventDefault();
    const targetPgn = overridePgn ?? pgnInput;
    setErrorMsg(null);
    setPreviewOption(null);

    if (!targetPgn.trim()) {
      setErrorMsg('Please paste a valid PGN or move list before analyzing.');
      return;
    }

    setIsAnalyzing(true);
    setProgress({ done: 0, total: 0 });
    try {
      const result = await analyzeGamePgnAsync(targetPgn, 2, (done, total) => {
        setProgress({ done, total });
      });
      setAnalyzedGame(result);
      const firstInteresting = result.plies.findIndex(
        (p) => p.classification === 'Inaccuracy' || p.classification === 'Mistake' || p.classification === 'Blunder'
      );
      setSelectedPlyIndex(firstInteresting !== -1 ? firstInteresting : Math.min(5, result.plies.length - 1));
      setShowImportPanel(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not parse PGN. Please check the move notation.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setPgnInput(text);
      setErrorMsg(null);
    };
    reader.readAsText(file);
  };

  const activePly: AnalyzedPly | null = useMemo(() => {
    if (!analyzedGame || selectedPlyIndex < 0) return null;
    return analyzedGame.plies[selectedPlyIndex] ?? null;
  }, [analyzedGame, selectedPlyIndex]);

  // Compute board state (either the active game ply OR the previewed alternative option PV)
  const boardView = useMemo(() => {
    if (!activePly) {
      return {
        fen: new Chess().fen(),
        lastMove: null as { from: string; to: string } | null,
        arrows: [] as BoardArrow[],
        evalCp: 20,
      };
    }

    if (previewOption) {
      const chess = new Chess(activePly.fenBefore);
      let last: { from: string; to: string } | null = null;
      const limit = Math.min(previewOption.step + 1, previewOption.option.pv.length);
      for (let i = 0; i < limit; i++) {
        const m = chess.move(previewOption.option.pv[i]);
        if (m) last = { from: m.from, to: m.to };
      }
      return {
        fen: chess.fen(),
        lastMove: last,
        arrows:
          previewOption.step === 0
            ? [{ from: previewOption.option.from, to: previewOption.option.to, color: 'green' as const }]
            : [],
        evalCp: previewOption.option.evalCp,
      };
    }

    return {
      fen: activePly.fenAfter,
      lastMove: { from: activePly.from, to: activePly.to },
      arrows: activePly.arrows,
      evalCp: activePly.evalAfter,
    };
  }, [activePly, previewOption]);

  const jumpToPly = (idx: number) => {
    setPreviewOption(null);
    setSelectedPlyIndex(idx);
  };

  const jumpToNextCriticalMoment = () => {
    if (!analyzedGame) return;
    const startSearch = selectedPlyIndex + 1;
    const found = analyzedGame.plies.findIndex(
      (p, idx) =>
        idx >= startSearch &&
        (p.classification === 'Inaccuracy' ||
          p.classification === 'Mistake' ||
          p.classification === 'Blunder')
    );
    if (found !== -1) {
      jumpToPly(found);
      return;
    }
    const wrapFound = analyzedGame.plies.findIndex(
      (p) =>
        p.classification === 'Inaccuracy' ||
        p.classification === 'Mistake' ||
        p.classification === 'Blunder'
    );
    if (wrapFound !== -1) jumpToPly(wrapFound);
  };

  // Group plies into move pairs for clean two-column notation table
  const moveRows = useMemo(() => {
    if (!analyzedGame) return [];
    const rows: Array<{
      moveNumber: number;
      white?: { ply: AnalyzedPly; index: number };
      black?: { ply: AnalyzedPly; index: number };
    }> = [];
    for (let i = 0; i < analyzedGame.plies.length; i += 2) {
      rows.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: analyzedGame.plies[i]
          ? { ply: analyzedGame.plies[i], index: i }
          : undefined,
        black: analyzedGame.plies[i + 1]
          ? { ply: analyzedGame.plies[i + 1], index: i + 1 }
          : undefined,
      });
    }
    return rows;
  }, [analyzedGame]);

  return (
    <div className="space-y-6" data-testid="game-analyzer">
      {/* Header & Actions */}
      <section className="bg-white border border-stone-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-stone-900">
            PGN Game Analyzer &amp; Move Options
          </h1>
          <p className="text-sm text-stone-600">
            Import any game PGN to grade moves, inspect your French breaks, and explore what the top candidate options were.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImportPanel((v) => !v)}
            className="px-4 py-2 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            {showImportPanel ? 'Close Import Form' : 'Import / Paste PGN'}
          </button>
        </div>
      </section>

      {/* Collapsible PGN Import Form + Sample Games */}
      {showImportPanel && (
        <section
          className="bg-white border border-stone-200 rounded-lg p-5 space-y-4"
          data-testid="pgn-import-panel"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleAnalyzeSubmit} className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="pgn-textarea"
                  className="text-sm font-semibold text-stone-900"
                >
                  Paste PGN or Algebraic Moves
                </label>
                <label className="text-xs font-medium text-[#1B4332] hover:underline flex items-center gap-1 cursor-pointer">
                  <FileUp className="w-3.5 h-3.5" />
                  <span>Upload .pgn file</span>
                  <input
                    type="file"
                    accept=".pgn,.txt"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <textarea
                id="pgn-textarea"
                rows={6}
                value={pgnInput}
                onChange={(e) => setPgnInput(e.target.value)}
                placeholder="Paste PGN headers and moves (e.g. 1. e4 e6 2. d4 d5 3. Nc3 Bb4 ...)"
                className="w-full rounded-md border border-stone-300 px-3 py-2 text-xs font-mono text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#1B4332]"
              />

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-center gap-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md px-3 py-2"
                >
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="px-4 py-2 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  {isAnalyzing ? 'Analyzing Moves...' : 'Analyze Game'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPgnInput('');
                    setErrorMsg(null);
                  }}
                  className="px-3 py-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </form>

            {/* Sample Games Picker */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="text-sm font-semibold text-stone-900">
                Or Load an Instructional French Game
              </div>
              <div className="space-y-2">
                {SAMPLE_PGN_GAMES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setPgnInput(sample.pgn);
                      handleAnalyzeSubmit(undefined, sample.pgn);
                    }}
                    className="w-full text-left p-3 rounded-md border border-stone-200 hover:border-[#1B4332] hover:bg-stone-50 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-stone-900">
                      {sample.eco} · {sample.title}
                    </div>
                    <div className="text-xs text-stone-500 mt-0.5">
                      {sample.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Analysis Progress Indicator */}
      {isAnalyzing && (
        <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-stone-700">
            <span>Evaluating positions and computing candidate move options...</span>
            <span className="font-mono-tabular">
              {progress.done}/{progress.total || '...'} plies
            </span>
          </div>
          <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1B4332] transition-all duration-150"
              style={{
                width: `${
                  progress.total > 0
                    ? Math.round((progress.done / progress.total) * 100)
                    : 15
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Analyzed Game Workspace */}
      {analyzedGame && (
        <div className="space-y-6">
          {/* Summary Strip */}
          <section className="bg-white border border-stone-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
            <div className="md:col-span-2 space-y-1">
              <div className="text-xs text-stone-500">
                {analyzedGame.event} · {analyzedGame.result} · {analyzedGame.openingName}
              </div>
              <div className="text-sm font-semibold text-stone-900">
                {analyzedGame.white} vs. {analyzedGame.black}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
                <span>
                  {analyzedGame.frenchStats.c5BreakMove
                    ? `...c5 Break on Move ${analyzedGame.frenchStats.c5BreakMove}`
                    : 'No ...c5 Break Played'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {analyzedGame.frenchStats.f6BreakMove
                    ? `...f6 Break on Move ${analyzedGame.frenchStats.f6BreakMove}`
                    : 'No ...f6 Break Played'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {analyzedGame.frenchStats.lightBishopActivated
                    ? 'c8 Bishop Activated'
                    : 'c8 Bishop Stayed Home'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div>
                <div className="text-xs text-stone-500">White Accuracy</div>
                <div className="text-lg font-semibold font-mono-tabular text-stone-900">
                  {analyzedGame.whiteAccuracy}%
                </div>
              </div>
              <div>
                <div className="text-xs text-stone-500">Black Accuracy</div>
                <div className="text-lg font-semibold font-mono-tabular text-[#1B4332]">
                  {analyzedGame.blackAccuracy}%
                </div>
              </div>
            </div>

            <div className="flex md:justify-end">
              <button
                type="button"
                onClick={jumpToNextCriticalMoment}
                className="px-3.5 py-2 rounded-md border border-stone-300 hover:bg-stone-50 text-stone-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                Next Mistake / Turning Point
              </button>
            </div>
          </section>

          {/* Two-Zone Analysis Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Board + Controls + Eval Chart */}
            <div className="lg:col-span-6 bg-white border border-stone-200 rounded-lg p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
                <span className="font-medium text-stone-900">
                  {previewOption
                    ? `Previewing Option: ${previewOption.option.san} (Step ${previewOption.step + 1}/${previewOption.option.pv.length})`
                    : activePly
                      ? `Move ${activePly.moveNumber}${activePly.turn === 'w' ? '.' : '...'}${activePly.san}`
                      : 'Starting Position'}
                </span>
                {previewOption && (
                  <button
                    type="button"
                    onClick={() => setPreviewOption(null)}
                    className="text-xs font-medium text-[#1B4332] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Exit Preview
                  </button>
                )}
              </div>

              <div className="flex items-stretch gap-3 max-w-[540px] mx-auto">
                <EvalBar evalCp={boardView.evalCp} orientation={orientation} />
                <div className="flex-1 min-w-0">
                  <ChessBoard
                    fen={boardView.fen}
                    orientation={orientation}
                    interactive={false}
                    lastMove={boardView.lastMove}
                    arrows={boardView.arrows}
                    theme={boardTheme}
                  />
                </div>
              </div>

              {/* Navigation Controls */}
              <div className="flex items-center justify-between gap-2 max-w-[540px] mx-auto">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="First move"
                    onClick={() => jumpToPly(-1)}
                    className="p-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <ChevronFirst className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Previous move"
                    onClick={() => jumpToPly(Math.max(-1, selectedPlyIndex - 1))}
                    className="p-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next move"
                    onClick={() =>
                      jumpToPly(
                        Math.min(analyzedGame.plies.length - 1, selectedPlyIndex + 1)
                      )
                    }
                    className="p-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Last move"
                    onClick={() => jumpToPly(analyzedGame.plies.length - 1)}
                    className="p-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <ChevronLast className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setOrientation((o) => (o === 'b' ? 'w' : 'b'))}
                  className="px-3 py-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <FlipVertical2 className="w-3.5 h-3.5" />
                  Flip Board
                </button>
              </div>

              {/* Advantage Graph */}
              <div className="pt-2 border-t border-stone-100 space-y-1.5 max-w-[540px] mx-auto">
                <div className="flex items-center justify-between text-[11px] text-stone-500">
                  <span>Evaluation Timeline (click any move)</span>
                  <span className="font-mono-tabular">
                    {activePly ? formatEval(activePly.evalAfter) : '0.0'}
                  </span>
                </div>
                <div className="w-full h-16 bg-stone-50 border border-stone-200 rounded overflow-hidden">
                  <svg
                    viewBox={`0 0 ${Math.max(100, analyzedGame.plies.length * 10)} 64`}
                    preserveAspectRatio="none"
                    className="w-full h-full"
                    aria-label="Game evaluation chart"
                  >
                    {/* Center equal line */}
                    <line
                      x1="0"
                      y1="32"
                      x2={Math.max(100, analyzedGame.plies.length * 10)}
                      y2="32"
                      stroke="#D6D3D1"
                      strokeWidth="1"
                    />
                    {analyzedGame.plies.map((p, i) => {
                      const clamped = Math.max(-500, Math.min(500, p.evalAfter));
                      const y = 32 - (clamped / 500) * 28;
                      const isSel = i === selectedPlyIndex;
                      const barH = Math.abs(32 - y);
                      const barY = clamped >= 0 ? y : 32;
                      const fill = isSel
                        ? '#1B4332'
                        : p.classification === 'Blunder'
                          ? '#DC2626'
                          : p.classification === 'Mistake'
                            ? '#EA580C'
                            : clamped >= 0
                              ? '#A8A29E'
                              : '#44403C';

                      return (
                        <g
                          key={p.ply}
                          onClick={() => jumpToPly(i)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={i * 10 + 1}
                            y={barY}
                            width="8"
                            height={Math.max(2, barH)}
                            fill={fill}
                            opacity={isSel ? 1 : 0.78}
                          />
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>

            {/* Right: Move Explanation + Candidate Options + Move List */}
            <div className="lg:col-span-6 space-y-4">
              {/* Active Move Critique & Candidate Options */}
              {activePly ? (
                <div
                  className="bg-white border border-stone-200 rounded-lg p-5 space-y-4"
                  data-testid="move-options-panel"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg font-semibold font-mono-tabular text-stone-900">
                        {activePly.moveNumber}
                        {activePly.turn === 'w' ? '.' : '...'}
                        {activePly.san}
                      </span>
                      {(() => {
                        const vis = classificationVisuals(activePly.classification);
                        const Icon = vis.Icon;
                        return (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium ${vis.bgClass} ${vis.textClass}`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            {vis.label}
                          </span>
                        );
                      })()}
                    </div>
                    <span className="text-xs font-mono-tabular text-stone-500">
                      Eval: {formatEval(activePly.evalBefore)} → {formatEval(activePly.evalAfter)}
                    </span>
                  </div>

                  <p className="text-sm text-stone-700 leading-relaxed">
                    {activePly.explanation}
                  </p>

                  {/* Candidate Move Options Table */}
                  <div className="pt-3 border-t border-stone-100 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-stone-900">
                        What Your Options Were
                      </h2>
                      <span className="text-xs text-stone-500">
                        Click Preview to inspect line on board
                      </span>
                    </div>

                    <div className="space-y-2">
                      {activePly.options.map((opt, idx) => {
                        const wasPlayed = opt.san === activePly.san;
                        const isPreviewing = previewOption?.option.san === opt.san;

                        return (
                          <div
                            key={opt.uci}
                            className={`p-3 rounded-md border transition-colors ${
                              isPreviewing
                                ? 'border-[#1B4332] bg-[#1B4332]/[0.04]'
                                : wasPlayed
                                  ? 'border-stone-300 bg-stone-50/80'
                                  : 'border-stone-200 bg-white'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-mono-tabular text-stone-400">
                                  #{idx + 1}
                                </span>
                                <span className="text-sm font-semibold font-mono-tabular text-stone-900">
                                  {opt.san}
                                </span>
                                <span className="text-xs font-mono-tabular font-medium text-[#1B4332]">
                                  {formatEval(opt.evalCp)}
                                </span>
                                {wasPlayed && (
                                  <span className="text-[11px] font-medium text-stone-600">
                                    · Played
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isPreviewing && opt.pv.length > 1 && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewOption((prev) =>
                                          prev && prev.step > 0
                                            ? { ...prev, step: prev.step - 1 }
                                            : prev
                                        )
                                      }
                                      disabled={previewOption.step <= 0}
                                      className="px-2 py-1 text-[11px] border border-stone-200 rounded bg-white disabled:opacity-40 cursor-pointer"
                                    >
                                      Prev
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewOption((prev) =>
                                          prev && prev.step < opt.pv.length - 1
                                            ? { ...prev, step: prev.step + 1 }
                                            : prev
                                        )
                                      }
                                      disabled={previewOption.step >= opt.pv.length - 1}
                                      className="px-2 py-1 text-[11px] border border-stone-200 rounded bg-white disabled:opacity-40 cursor-pointer"
                                    >
                                      Next
                                    </button>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewOption(
                                      isPreviewing ? null : { option: opt, step: 0 }
                                    )
                                  }
                                  className="px-2.5 py-1 rounded border border-stone-200 hover:bg-stone-100 text-xs font-medium text-stone-800 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <Play className="w-3 h-3" />
                                  {isPreviewing ? 'Stop' : 'Preview'}
                                </button>
                              </div>
                            </div>

                            <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                              {opt.reason}
                            </p>

                            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-stone-500">
                              {opt.tags.length > 0 && (
                                <span>{opt.tags.join(' · ')}</span>
                              )}
                              {opt.pv.length > 1 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-tabular text-stone-500">
                                    Line: {opt.pv.slice(0, 4).join(' ')}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-stone-200 rounded-lg p-5 text-sm text-stone-600">
                  Starting position. Step forward to inspect move evaluations and candidate options.
                </div>
              )}

              {/* Full Game Move List */}
              <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-stone-900">
                    Game Move List
                  </h3>
                  <span className="text-xs text-stone-500 font-mono-tabular">
                    {analyzedGame.plies.length} plies
                  </span>
                </div>

                <div className="max-h-[260px] overflow-y-auto studio-scroll divide-y divide-stone-100 text-xs">
                  {moveRows.map((row) => (
                    <div
                      key={row.moveNumber}
                      className="grid grid-cols-12 items-center py-1 gap-1"
                    >
                      <div className="col-span-2 font-mono-tabular text-stone-400 pl-1">
                        {row.moveNumber}.
                      </div>

                      {row.white && (
                        <button
                          type="button"
                          onClick={() => jumpToPly(row.white!.index)}
                          className={`col-span-5 text-left px-2 py-1 rounded flex items-center justify-between font-mono-tabular cursor-pointer transition-colors ${
                            selectedPlyIndex === row.white.index
                              ? 'bg-[#1B4332] text-white font-semibold'
                              : 'hover:bg-stone-100 text-stone-800'
                          }`}
                        >
                          <span>{row.white.ply.san}</span>
                          {row.white.ply.classification !== 'Good' &&
                            row.white.ply.classification !== 'Excellent' &&
                            row.white.ply.classification !== 'Best' && (
                              <span
                                className={`text-[10px] font-sans ${
                                  selectedPlyIndex === row.white.index
                                    ? 'text-stone-200'
                                    : classificationVisuals(row.white.ply.classification)
                                        .textClass
                                }`}
                              >
                                {row.white.ply.classification}
                              </span>
                            )}
                        </button>
                      )}

                      {row.black ? (
                        <button
                          type="button"
                          onClick={() => jumpToPly(row.black!.index)}
                          className={`col-span-5 text-left px-2 py-1 rounded flex items-center justify-between font-mono-tabular cursor-pointer transition-colors ${
                            selectedPlyIndex === row.black.index
                              ? 'bg-[#1B4332] text-white font-semibold'
                              : 'hover:bg-stone-100 text-stone-800'
                          }`}
                        >
                          <span>{row.black.ply.san}</span>
                          {row.black.ply.classification !== 'Good' &&
                            row.black.ply.classification !== 'Excellent' &&
                            row.black.ply.classification !== 'Best' && (
                              <span
                                className={`text-[10px] font-sans ${
                                  selectedPlyIndex === row.black.index
                                    ? 'text-stone-200'
                                    : classificationVisuals(row.black.ply.classification)
                                        .textClass
                                }`}
                              >
                                {row.black.ply.classification}
                              </span>
                            )}
                        </button>
                      ) : (
                        <div className="col-span-5" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
