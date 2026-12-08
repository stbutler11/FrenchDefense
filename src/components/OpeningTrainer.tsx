import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FlipVertical2,
  GitBranch,
  HelpCircle,
  RotateCcw,
  SkipForward,
  XCircle,
} from 'lucide-react';
import { FRENCH_LINES } from '../chess/repertoire';
import {
  advanceOpponentTurn,
  createTrainerSession,
  getActiveDrillPath,
  getBranchesAtFen,
  getCurrentBranches,
  getExpectedNode,
  requestTrainerHint,
  rewindTrainerToStep,
  selectTrainerBranch,
  submitUserTrainerMove,
  type BranchOption,
  type TrainerProgress,
  type TrainerState,
} from '../chess/trainer';
import type { BoardArrow, SquareHighlight } from '../chess/types';
import { BoardTheme, ChessBoard } from './ChessBoard';

const STORAGE_KEY = 'french_defence_trainer_progress_v1';

function loadProgress(): TrainerProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as TrainerProgress;
  } catch {
    // Ignore storage errors
  }
  return {
    completedLineIds: {},
    bestStreak: 0,
    totalCorrect: 0,
    totalAttempts: 0,
  };
}

interface OpeningTrainerProps {
  initialLineId?: string | 'all';
  boardTheme: BoardTheme;
}

export const OpeningTrainer: React.FC<OpeningTrainerProps> = ({
  initialLineId = 'winawer-main',
  boardTheme,
}) => {
  const [selectedLineId, setSelectedLineId] = useState<string | 'all'>(initialLineId);
  const [includeSidelines, setIncludeSidelines] = useState<boolean>(true);
  const [allowCrossLine, setAllowCrossLine] = useState<boolean>(true);
  const [hideBranchSans, setHideBranchSans] = useState<boolean>(false);
  const [pauseOpponentAuto, setPauseOpponentAuto] = useState<boolean>(false);
  const [orientation, setOrientation] = useState<'w' | 'b'>('b');
  const [progress, setProgress] = useState<TrainerProgress>(() => loadProgress());

  const [trainer, setTrainer] = useState<TrainerState>(() =>
    createTrainerSession(initialLineId, true, 0, true)
  );

  // Sync if user clicks "Drill This Line" from LinesExplorer
  useEffect(() => {
    setSelectedLineId(initialLineId);
    setPauseOpponentAuto(false);
    setTrainer(createTrainerSession(initialLineId, includeSidelines, 0, allowCrossLine));
  }, [initialLineId]);

  const activePath = useMemo(() => getActiveDrillPath(trainer), [trainer]);
  const expectedNode = useMemo(() => getExpectedNode(trainer), [trainer]);
  const currentBranches = useMemo(() => getCurrentBranches(trainer), [trainer]);

  // Also check if the immediately preceding White move was a branch point so user can switch White's reply in 1 click
  const lastWhiteStepIndex = useMemo(() => {
    for (let i = trainer.history.length - 1; i >= 0; i--) {
      if (trainer.history[i].turn === 'w' && trainer.history[i].branchCountBefore > 1) {
        return i;
      }
    }
    return -1;
  }, [trainer.history]);

  const lastWhiteBranches = useMemo(() => {
    if (lastWhiteStepIndex === -1) return [];
    const step = trainer.history[lastWhiteStepIndex];
    return getBranchesAtFen(step.fenBefore, step.lineId, step.san);
  }, [trainer.history, lastWhiteStepIndex]);

  // Persist progress
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage errors
    }
  }, [progress]);

  // Auto-play White's turn unless paused at a White branch choice
  useEffect(() => {
    if (!expectedNode || trainer.feedback === 'completed' || pauseOpponentAuto) return;
    if (expectedNode.turn === 'w') {
      const timer = window.setTimeout(() => {
        setTrainer((prev) => advanceOpponentTurn(prev));
      }, 360);
      return () => window.clearTimeout(timer);
    }
  }, [expectedNode, trainer.feedback, pauseOpponentAuto]);

  const restartWithOptions = (
    lineId: string | 'all',
    sidelines: boolean,
    pathIdx = 0,
    crossLine = allowCrossLine
  ) => {
    setSelectedLineId(lineId);
    setIncludeSidelines(sidelines);
    setAllowCrossLine(crossLine);
    setPauseOpponentAuto(false);
    setTrainer(createTrainerSession(lineId, sidelines, pathIdx, crossLine));
  };

  const recordOutcomeProgress = (
    prevState: TrainerState,
    nextState: TrainerState
  ) => {
    const addedCorrect =
      nextState.correctInSession > prevState.correctInSession ? 1 : 0;
    const addedMistake =
      nextState.mistakesInSession > prevState.mistakesInSession ? 1 : 0;

    if (addedCorrect || addedMistake || nextState.feedback === 'completed') {
      setProgress((prev) => {
        const nextCompleted = { ...prev.completedLineIds };
        if (nextState.feedback === 'completed') {
          nextCompleted[nextState.activeLineId] =
            (nextCompleted[nextState.activeLineId] ?? 0) + 1;
        }
        return {
          completedLineIds: nextCompleted,
          bestStreak: Math.max(prev.bestStreak, nextState.streak),
          totalCorrect: prev.totalCorrect + addedCorrect,
          totalAttempts: prev.totalAttempts + addedCorrect + addedMistake,
        };
      });
    }
  };

  const handleUserMove = (
    from: string,
    to: string,
    promotion: 'q' | 'r' | 'b' | 'n' = 'q'
  ) => {
    if (!expectedNode || expectedNode.turn !== 'b') return;
    const nextState = submitUserTrainerMove(trainer, from, to, promotion);
    setTrainer(nextState);
    recordOutcomeProgress(trainer, nextState);
  };

  const handleChooseBranch = (branch: BranchOption) => {
    setPauseOpponentAuto(false);
    const nextState = selectTrainerBranch(trainer, branch.san);
    setTrainer(nextState);
    recordOutcomeProgress(trainer, nextState);
  };

  const handleRewindToStep = (historyIndex: number) => {
    const targetStep = trainer.history[historyIndex];
    if (!targetStep) return;
    // If rewinding to a White branch point, pause White auto-play so user can choose which White branch to face
    setPauseOpponentAuto(targetStep.turn === 'w');
    setTrainer((prev) => rewindTrainerToStep(prev, historyIndex));
  };

  const handleRevealMove = () => {
    if (!expectedNode || expectedNode.turn !== 'b') return;
    setTrainer((prev) => ({
      ...prev,
      hintLevel: 2,
      feedback: 'hint_shown',
      feedbackMessage: `Solution: Play ${expectedNode.moveNumber}...${expectedNode.san}. ${expectedNode.comment}`,
    }));
  };

  const nextBranch = () => {
    const nextIdx = (trainer.pathIndex + 1) % Math.max(1, trainer.paths.length);
    restartWithOptions(selectedLineId, includeSidelines, nextIdx, allowCrossLine);
  };

  const arrows: BoardArrow[] = useMemo(() => {
    if (trainer.hintLevel >= 2 && expectedNode) {
      return [{ from: expectedNode.from, to: expectedNode.to, color: 'green' }];
    }
    return [];
  }, [trainer.hintLevel, expectedNode]);

  const highlights: SquareHighlight[] = useMemo(() => {
    if (trainer.hintLevel === 1 && expectedNode) {
      return [{ square: expectedNode.from, color: 'amber' }];
    }
    return [];
  }, [trainer.hintLevel, expectedNode]);

  const totalMovesInPath = activePath?.nodes.length ?? 1;
  const userMovesDone = activePath
    ? activePath.nodes.slice(0, trainer.stepIndex).filter((n) => n.turn === 'b').length
    : 0;
  const totalUserMoves = activePath
    ? activePath.nodes.filter((n) => n.turn === 'b').length
    : 1;
  const progressPct = Math.round((trainer.stepIndex / totalMovesInPath) * 100);

  const sessionTotal = trainer.correctInSession + trainer.mistakesInSession;
  const sessionAccuracy =
    sessionTotal > 0
      ? Math.round((trainer.correctInSession / sessionTotal) * 100)
      : 100;

  const isAtBranchPoint = currentBranches.length > 1;
  const turnForCurrentBranches = currentBranches[0]?.turn ?? 'b';

  return (
    <div className="space-y-6" data-testid="opening-trainer">
      {/* Top Controls Bar */}
      <section className="bg-white border border-stone-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-stone-900">
            Active-Recall Opening Trainer
          </h1>
          <p className="text-sm text-stone-600">
            Play Black’s French Defence moves or branch across variations at any marked branch point.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="trainer-line-select" className="text-xs font-medium text-stone-600">
              Start Line:
            </label>
            <select
              id="trainer-line-select"
              value={selectedLineId}
              onChange={(e) =>
                restartWithOptions(e.target.value, includeSidelines, 0, allowCrossLine)
              }
              className="text-xs border border-stone-200 rounded-md px-2.5 py-1.5 bg-white text-stone-900 cursor-pointer"
            >
              <option value="all">All French Lines ({FRENCH_LINES.length} variations)</option>
              {FRENCH_LINES.map((line) => (
                <option key={line.id} value={line.id}>
                  {line.eco} · {line.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg">
            <button
              type="button"
              onClick={() =>
                restartWithOptions(selectedLineId, false, 0, allowCrossLine)
              }
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                !includeSidelines
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Main Lines
            </button>
            <button
              type="button"
              onClick={() =>
                restartWithOptions(selectedLineId, true, 0, allowCrossLine)
              }
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                includeSidelines
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              With Sidelines
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-xs text-stone-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allowCrossLine}
              onChange={(e) =>
                restartWithOptions(
                  selectedLineId,
                  includeSidelines,
                  trainer.pathIndex,
                  e.target.checked
                )
              }
              className="rounded border-stone-300 text-[#1B4332] focus:ring-[#1B4332]"
            />
            <span>Cross-Line Branching</span>
          </label>
        </div>
      </section>

      {/* Main Trainer Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white border border-stone-200 rounded-lg p-4 sm:p-5 space-y-4">
          <div className="max-w-[540px] mx-auto space-y-3">
            {/* Active Line & Branch Point Status Strip */}
            <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium text-stone-900 truncate">
                  {trainer.activeEco} · {trainer.activeLineName}
                </span>
                {isAtBranchPoint && (
                  <span
                    className="inline-flex items-center gap-1 text-[#1B4332] font-semibold whitespace-nowrap shrink-0"
                    data-testid="branch-point-indicator"
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    Branch Point ({currentBranches.length})
                  </span>
                )}
              </div>
              <span className="font-mono-tabular whitespace-nowrap shrink-0">
                {userMovesDone}/{totalUserMoves} Black moves
              </span>
            </div>

            <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1B4332] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <ChessBoard
              fen={trainer.fen}
              orientation={orientation}
              interactive={trainer.feedback !== 'completed' && expectedNode?.turn === 'b'}
              allowedColor="b"
              lastMove={trainer.lastMove}
              arrows={arrows}
              highlights={highlights}
              theme={boardTheme}
              onMove={handleUserMove}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTrainer((prev) => requestTrainerHint(prev))}
                  disabled={!expectedNode || expectedNode.turn !== 'b'}
                  className="px-3 py-2 rounded-md border border-stone-200 hover:bg-stone-100 disabled:opacity-45 text-stone-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Hint
                </button>
                <button
                  type="button"
                  onClick={handleRevealMove}
                  disabled={!expectedNode || expectedNode.turn !== 'b'}
                  className="px-3 py-2 rounded-md border border-stone-200 hover:bg-stone-100 disabled:opacity-45 text-stone-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Show Move
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation((o) => (o === 'b' ? 'w' : 'b'))}
                  className="px-3 py-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FlipVertical2 className="w-3.5 h-3.5" />
                  Flip
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    restartWithOptions(
                      selectedLineId,
                      includeSidelines,
                      trainer.pathIndex,
                      allowCrossLine
                    )
                  }
                  className="px-3 py-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restart
                </button>
                {trainer.paths.length > 1 && (
                  <button
                    type="button"
                    onClick={nextBranch}
                    className="px-3 py-2 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    Next Branch
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Coaching, Branch Explorer & Move History Panel */}
        <div className="lg:col-span-6 space-y-4">
          {/* Coaching Feedback Card */}
          <div
            className={`border rounded-lg p-4 space-y-2.5 ${
              trainer.feedback === 'incorrect'
                ? 'bg-red-50/70 border-red-200'
                : trainer.feedback === 'completed' ||
                    trainer.feedback === 'correct' ||
                    trainer.feedback === 'branched'
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-white border-stone-200'
            }`}
            data-testid="trainer-feedback"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {trainer.feedback === 'incorrect' ? (
                  <XCircle className="w-4 h-4 text-red-700 shrink-0" />
                ) : trainer.feedback === 'completed' ||
                  trainer.feedback === 'correct' ||
                  trainer.feedback === 'branched' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <HelpCircle className="w-4 h-4 text-stone-600 shrink-0" />
                )}
                <span className="text-xs font-semibold text-stone-800">
                  {trainer.feedback === 'incorrect'
                    ? 'Not in Repertoire'
                    : trainer.feedback === 'completed'
                      ? 'Drill Completed'
                      : trainer.feedback === 'branched'
                        ? 'Branched to New Line'
                        : trainer.feedback === 'correct'
                          ? 'Correct Move'
                          : trainer.feedback === 'hint_shown'
                            ? 'Trainer Hint'
                            : pauseOpponentAuto
                              ? 'Choose White’s Branch'
                              : trainer.feedback === 'opponent_moving'
                                ? 'Opponent Moving'
                                : 'Your Turn · Black'}
                </span>
              </div>

              {pauseOpponentAuto && expectedNode?.turn === 'w' && (
                <button
                  type="button"
                  onClick={() => {
                    setPauseOpponentAuto(false);
                    setTrainer((prev) => advanceOpponentTurn(prev));
                  }}
                  className="text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
                >
                  Auto-play {expectedNode.san}
                </button>
              )}
            </div>

            <p className="text-sm text-stone-800 leading-relaxed">
              {trainer.feedbackMessage}
            </p>

            {trainer.feedback === 'completed' && (
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={nextBranch}
                  className="px-4 py-2 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  Practice Next Line
                </button>
                <button
                  type="button"
                  onClick={() =>
                    restartWithOptions(
                      selectedLineId,
                      includeSidelines,
                      trainer.pathIndex,
                      allowCrossLine
                    )
                  }
                  className="px-4 py-2 rounded-md border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-medium transition-colors cursor-pointer"
                >
                  Drill Again
                </button>
              </div>
            )}
          </div>

          {/* Interactive Branch Points & Reasons Panel */}
          <div
            className="bg-white border border-stone-200 rounded-lg p-4 space-y-3"
            data-testid="branch-options-panel"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#1B4332]" />
                <h2 className="text-sm font-semibold text-stone-900">
                  {isAtBranchPoint
                    ? turnForCurrentBranches === 'w'
                      ? `White Branch Point (${currentBranches.length} options)`
                      : `Black Branch Point (${currentBranches.length} lines)`
                    : 'Repertoire Continuation'}
                </h2>
              </div>

              {turnForCurrentBranches === 'b' && currentBranches.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHideBranchSans((v) => !v)}
                  className="text-xs font-medium text-stone-600 hover:text-stone-900 flex items-center gap-1 cursor-pointer"
                >
                  {hideBranchSans ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      Show branch moves
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      Hide branch moves
                    </>
                  )}
                </button>
              )}
            </div>

            {currentBranches.length > 0 ? (
              <div className="space-y-2">
                {currentBranches.map((branch) => {
                  const movePrefix = `${branch.targetNode.moveNumber}${
                    branch.turn === 'w' ? '.' : '...'
                  }`;
                  const displayMove =
                    hideBranchSans && branch.turn === 'b'
                      ? `${movePrefix}???`
                      : `${movePrefix}${branch.san}`;

                  return (
                    <div
                      key={`${branch.lineId}-${branch.san}`}
                      className={`p-3 rounded-md border transition-colors ${
                        branch.isCurrentTarget
                          ? 'border-[#1B4332] bg-[#1B4332]/[0.04]'
                          : 'border-stone-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-tabular text-xs font-semibold text-stone-900">
                            {displayMove}
                          </span>
                          <span className="text-xs font-medium text-stone-800 truncate">
                            {branch.title}
                          </span>
                          <span className="text-[11px] text-stone-500 whitespace-nowrap">
                            · {branch.eco} {branch.isSideline ? '· Sideline' : ''}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleChooseBranch(branch)}
                          className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            branch.isCurrentTarget
                              ? 'bg-[#1B4332] text-white hover:bg-[#143326]'
                              : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                          }`}
                        >
                          {branch.turn === 'w' ? 'Face This Line' : 'Branch Here'}
                        </button>
                      </div>

                      <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                        <span className="font-medium text-stone-700">Reason: </span>
                        {branch.reason}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-stone-500">
                End of this repertoire branch. Click any branch point in the move list below or start the next branch.
              </p>
            )}

            {/* Quick switch if White just played a branch move and user wants to test an alternative White reply */}
            {lastWhiteStepIndex !== -1 &&
              lastWhiteBranches.length > 1 &&
              expectedNode?.turn === 'b' && (
                <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                  <span>
                    White played{' '}
                    <span className="font-mono-tabular font-medium text-stone-800">
                      {trainer.history[lastWhiteStepIndex].moveNumber}.{' '}
                      {trainer.history[lastWhiteStepIndex].san}
                    </span>{' '}
                    ({lastWhiteBranches.length} White options there)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRewindToStep(lastWhiteStepIndex)}
                    className="text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
                  >
                    Switch White’s Reply
                  </button>
                </div>
              )}
          </div>

          {/* Played Sequence with Marked Branch Points + Session Stats */}
          <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900">
                Played Sequence &amp; Branch Points
              </h3>
              <span className="text-xs text-stone-500">
                Click any move to rewind &amp; branch
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs font-mono-tabular text-stone-800">
              {trainer.history.length > 0 ? (
                trainer.history.map((step, idx) => {
                  const isBranch = step.branchCountBefore > 1;
                  return (
                    <button
                      key={`${step.ply}-${step.san}`}
                      type="button"
                      onClick={() => handleRewindToStep(idx)}
                      title={
                        isBranch
                          ? `Branch point (${step.branchCountBefore} lines: ${step.branchSummary.join(', ')}) — click to rewind`
                          : `Rewind before ${step.moveNumber}${step.turn === 'w' ? '.' : '...'}${step.san}`
                      }
                      className={`px-2 py-1 rounded border flex items-center gap-1 transition-colors cursor-pointer ${
                        isBranch
                          ? 'border-[#1B4332]/35 bg-[#1B4332]/[0.06] text-[#1B4332] hover:bg-[#1B4332]/15 font-medium'
                          : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
                      }`}
                    >
                      <span>
                        {step.turn === 'w' ? `${step.moveNumber}.` : `${step.moveNumber}...`}
                        {step.san}
                      </span>
                      {isBranch && (
                        <GitBranch className="w-3 h-3 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })
              ) : (
                <span className="text-stone-400 font-sans">
                  Waiting for 1. e4...
                </span>
              )}
            </div>

            <div className="pt-2 border-t border-stone-100 grid grid-cols-3 gap-2 text-center">
              <div className="py-2 px-2 rounded bg-stone-50">
                <div className="text-sm font-semibold font-mono-tabular text-stone-900">
                  {sessionAccuracy}%
                </div>
                <div className="text-[11px] text-stone-500">Accuracy</div>
              </div>
              <div className="py-2 px-2 rounded bg-stone-50">
                <div className="text-sm font-semibold font-mono-tabular text-stone-900">
                  {trainer.streak}
                </div>
                <div className="text-[11px] text-stone-500">Move Streak</div>
              </div>
              <div className="py-2 px-2 rounded bg-stone-50">
                <div className="text-sm font-semibold font-mono-tabular text-stone-900">
                  {progress.bestStreak}
                </div>
                <div className="text-[11px] text-stone-500">Best Streak</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
