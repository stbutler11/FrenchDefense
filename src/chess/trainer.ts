import { Chess } from 'chess.js';
import { FRENCH_LINES, normalizeFenKey } from './repertoire';
import type { FrenchLine, MoveNode, VariationCategory } from './types';

export interface DrillPath {
  id: string;
  lineId: string;
  lineName: string;
  eco: string;
  label: string;
  nodes: MoveNode[];
}

export interface BranchOption {
  san: string;
  from: string;
  to: string;
  turn: 'w' | 'b';
  lineId: string;
  lineName: string;
  eco: string;
  variation: VariationCategory;
  title: string;
  reason: string;
  isSideline: boolean;
  isCurrentTarget: boolean;
  targetNode: MoveNode;
  continuation: MoveNode[];
}

export interface PlayedStepRecord {
  ply: number;
  moveNumber: number;
  turn: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  lineId: string;
  lineName: string;
  eco: string;
  branchCountBefore: number;
  branchSummary: string[];
  node: MoveNode;
}

export interface TrainerProgress {
  completedLineIds: Record<string, number>;
  bestStreak: number;
  totalCorrect: number;
  totalAttempts: number;
}

export type TrainerFeedback =
  | 'idle'
  | 'waiting_for_user'
  | 'opponent_moving'
  | 'correct'
  | 'branched'
  | 'incorrect'
  | 'hint_shown'
  | 'completed';

export interface TrainerState {
  paths: DrillPath[];
  pathIndex: number;
  stepIndex: number;
  fen: string;
  lastMove: { from: string; to: string } | null;
  activeLineId: string;
  activeLineName: string;
  activeEco: string;
  activeBranchLabel: string;
  history: PlayedStepRecord[];
  allowCrossLineBranching: boolean;
  feedback: TrainerFeedback;
  feedbackMessage: string;
  hintLevel: 0 | 1 | 2;
  attemptsOnStep: number;
  mistakesInSession: number;
  correctInSession: number;
  streak: number;
}

interface IndexedTransition {
  line: FrenchLine;
  node: MoveNode;
  fenBefore: string;
  continuation: MoveNode[];
}

function getMainContinuationFrom(node: MoveNode): MoveNode[] {
  const result: MoveNode[] = [node];
  let cur = node;
  while (cur.children.length > 0) {
    const next = cur.children.find((c) => !c.isSideline) ?? cur.children[0];
    result.push(next);
    cur = next;
  }
  return result;
}

function buildTransitionIndex(): Map<string, IndexedTransition[]> {
  const map = new Map<string, IndexedTransition[]>();

  for (const line of FRENCH_LINES) {
    const walk = (node: MoveNode, fenBefore: string) => {
      const key = normalizeFenKey(fenBefore);
      const list = map.get(key) ?? [];
      list.push({
        line,
        node,
        fenBefore,
        continuation: getMainContinuationFrom(node),
      });
      map.set(key, list);

      for (const child of node.children) {
        walk(child, node.fen);
      }
    };

    for (const root of line.rootMoves) {
      walk(root, line.startingFen);
    }
  }

  return map;
}

const REPERTOIRE_TRANSITION_INDEX = buildTransitionIndex();

function deriveBranchTitle(node: MoveNode, line: FrenchLine): string {
  if (node.planTitle) return node.planTitle;
  const shortLine = line.name.split(':')[0].trim();
  return `${node.moveNumber}${node.turn === 'w' ? '.' : '...'}${node.san} · ${shortLine}`;
}

function deriveBranchReason(node: MoveNode, line: FrenchLine): string {
  if (node.branchReason) return node.branchReason;
  return node.comment || line.summary;
}

/**
 * Returns all unique repertoire moves (across main lines and sidelines) available from a given FEN.
 */
export function getBranchesAtFen(
  fen: string,
  activeLineId?: string,
  expectedSan?: string
): BranchOption[] {
  const key = normalizeFenKey(fen);
  const entries = REPERTOIRE_TRANSITION_INDEX.get(key) ?? [];
  if (entries.length === 0) return [];

  // Group by SAN so duplicate opening moves (e.g. 1. e4 in all 8 lines) consolidate cleanly
  const bySan = new Map<string, IndexedTransition[]>();
  for (const entry of entries) {
    const bucket = bySan.get(entry.node.san) ?? [];
    bucket.push(entry);
    bySan.set(entry.node.san, bucket);
  }

  const options: BranchOption[] = [];

  for (const [san, group] of bySan.entries()) {
    // Pick best representative: prefer activeLineId if present, else main line
    const preferred =
      group.find((g) => g.line.id === activeLineId) ??
      group.find((g) => !g.node.isSideline) ??
      group[0];

    const distinctVariations = Array.from(new Set(group.map((g) => g.line.variation)));
    const isSharedOpening = group.length > 2;

    const title = isSharedOpening
      ? `${preferred.node.moveNumber}${preferred.node.turn === 'w' ? '.' : '...'}${san} (${distinctVariations.slice(0, 3).join(', ')}${distinctVariations.length > 3 ? '…' : ''})`
      : deriveBranchTitle(preferred.node, preferred.line);

    const reason = deriveBranchReason(preferred.node, preferred.line);

    options.push({
      san,
      from: preferred.node.from,
      to: preferred.node.to,
      turn: preferred.node.turn,
      lineId: preferred.line.id,
      lineName: preferred.line.name,
      eco: preferred.line.eco,
      variation: preferred.line.variation,
      title,
      reason,
      isSideline: preferred.node.isSideline,
      isCurrentTarget: expectedSan === san,
      targetNode: preferred.node,
      continuation: preferred.continuation,
    });
  }

  // Sort so current target is first, then main lines, then sidelines
  options.sort((a, b) => {
    if (a.isCurrentTarget !== b.isCurrentTarget) return a.isCurrentTarget ? -1 : 1;
    if (a.isSideline !== b.isSideline) return a.isSideline ? 1 : -1;
    return 0;
  });

  return options;
}

export function extractDrillPaths(
  line: FrenchLine,
  includeSidelines: boolean
): DrillPath[] {
  const results: DrillPath[] = [];

  const dfs = (node: MoveNode, acc: MoveNode[], branchLabel: string) => {
    const nextAcc = [...acc, node];
    if (node.children.length === 0) {
      results.push({
        id: `${line.id}::${results.length}`,
        lineId: line.id,
        lineName: line.name,
        eco: line.eco,
        label: branchLabel,
        nodes: nextAcc,
      });
      return;
    }

    const childrenToVisit = includeSidelines
      ? node.children
      : [node.children.find((c) => !c.isSideline) ?? node.children[0]];

    childrenToVisit.forEach((child, idx) => {
      const childLabel =
        child.isSideline && child.planTitle
          ? child.planTitle
          : idx > 0
            ? `Sideline (${child.moveNumber}${child.turn === 'w' ? '.' : '...'}${child.san})`
            : branchLabel;
      dfs(child, nextAcc, childLabel);
    });
  };

  const roots = includeSidelines ? line.rootMoves : [line.rootMoves[0]];
  roots.forEach((r) => dfs(r, [], 'Main Line'));

  return results;
}

export function buildDrillPathsForSelection(
  selectedLineId: string | 'all',
  includeSidelines: boolean
): DrillPath[] {
  if (selectedLineId === 'all') {
    return FRENCH_LINES.flatMap((l) => extractDrillPaths(l, includeSidelines));
  }
  const line = FRENCH_LINES.find((l) => l.id === selectedLineId) ?? FRENCH_LINES[0];
  return extractDrillPaths(line, includeSidelines);
}

export function createTrainerSession(
  selectedLineId: string | 'all',
  includeSidelines: boolean,
  pathIndex = 0,
  allowCrossLineBranching = true
): TrainerState {
  const paths = buildDrillPathsForSelection(selectedLineId, includeSidelines);
  const safeIndex = paths.length > 0 ? pathIndex % paths.length : 0;
  const active = paths[safeIndex];
  const startFen = new Chess().fen();

  return {
    paths,
    pathIndex: safeIndex,
    stepIndex: 0,
    fen: startFen,
    lastMove: null,
    activeLineId: active?.lineId ?? FRENCH_LINES[0].id,
    activeLineName: active?.lineName ?? FRENCH_LINES[0].name,
    activeEco: active?.eco ?? FRENCH_LINES[0].eco,
    activeBranchLabel: active?.label ?? 'Main Line',
    history: [],
    allowCrossLineBranching,
    feedback: 'opponent_moving',
    feedbackMessage: 'White to open — preparing the first move...',
    hintLevel: 0,
    attemptsOnStep: 0,
    mistakesInSession: 0,
    correctInSession: 0,
    streak: 0,
  };
}

export function getActiveDrillPath(state: TrainerState): DrillPath | undefined {
  return state.paths[state.pathIndex];
}

export function getExpectedNode(state: TrainerState): MoveNode | undefined {
  const path = getActiveDrillPath(state);
  if (!path) return undefined;
  return path.nodes[state.stepIndex];
}

export function getCurrentBranches(state: TrainerState): BranchOption[] {
  const expected = getExpectedNode(state);
  if (state.allowCrossLineBranching) {
    return getBranchesAtFen(state.fen, state.activeLineId, expected?.san);
  }
  // Scope strictly to current line's paths
  const seen = new Set<string>();
  const opts: BranchOption[] = [];
  for (const p of state.paths) {
    if (p.nodes.length <= state.stepIndex) continue;
    const candidate = p.nodes[state.stepIndex];
    if (seen.has(candidate.san)) continue;
    // Verify prefix matches
    let prefixOk = true;
    for (let i = 0; i < state.stepIndex; i++) {
      if (p.nodes[i].san !== state.history[i]?.san) {
        prefixOk = false;
        break;
      }
    }
    if (!prefixOk) continue;
    seen.add(candidate.san);
    const lineObj = FRENCH_LINES.find((l) => l.id === p.lineId) ?? FRENCH_LINES[0];
    opts.push({
      san: candidate.san,
      from: candidate.from,
      to: candidate.to,
      turn: candidate.turn,
      lineId: p.lineId,
      lineName: p.lineName,
      eco: p.eco,
      variation: lineObj.variation,
      title: deriveBranchTitle(candidate, lineObj),
      reason: deriveBranchReason(candidate, lineObj),
      isSideline: candidate.isSideline,
      isCurrentTarget: expected?.san === candidate.san,
      targetNode: candidate,
      continuation: p.nodes.slice(state.stepIndex),
    });
  }
  return opts;
}

function buildSplicedDrillPath(
  history: PlayedStepRecord[],
  branch: BranchOption
): DrillPath {
  const prefixNodes = history.map((h) => h.node);
  return {
    id: `${branch.lineId}::branch::${branch.san}`,
    lineId: branch.lineId,
    lineName: branch.lineName,
    eco: branch.eco,
    label: branch.isSideline
      ? branch.title
      : branch.lineName.split(':')[0].trim(),
    nodes: [...prefixNodes, ...branch.continuation],
  };
}

function applyMatchedMoveToState(
  state: TrainerState,
  matchedNode: MoveNode,
  updatedPaths: DrillPath[],
  updatedPathIndex: number,
  branched: boolean,
  branchMeta?: {
    lineId: string;
    lineName: string;
    eco: string;
    label: string;
    reason: string;
  },
  branchesHere?: BranchOption[]
): TrainerState {
  const nextStep = state.stepIndex + 1;
  const activePath = updatedPaths[updatedPathIndex];
  const isCompleted = nextStep >= activePath.nodes.length;
  const firstTry = state.attemptsOnStep === 0;

  const lineId = branchMeta?.lineId ?? activePath.lineId;
  const lineName = branchMeta?.lineName ?? activePath.lineName;
  const eco = branchMeta?.eco ?? activePath.eco;
  const branchLabel = branchMeta?.label ?? activePath.label;

  const currentBranches =
    branchesHere ?? getBranchesAtFen(state.fen, lineId, matchedNode.san);

  const historyEntry: PlayedStepRecord = {
    ply: nextStep,
    moveNumber: matchedNode.moveNumber,
    turn: matchedNode.turn,
    san: matchedNode.san,
    from: matchedNode.from,
    to: matchedNode.to,
    fenBefore: state.fen,
    fenAfter: matchedNode.fen,
    lineId,
    lineName,
    eco,
    branchCountBefore: currentBranches.length,
    branchSummary: currentBranches.map((b) => `${b.san} (${b.variation})`),
    node: matchedNode,
  };

  const nextBranches = getBranchesAtFen(matchedNode.fen, lineId);
  const nextTurnIsBranch = nextBranches.length > 1;

  const prefixText = branched
    ? `Branched into ${lineName.split(':')[0]} (${matchedNode.moveNumber}${
        matchedNode.turn === 'w' ? '.' : '...'
      }${matchedNode.san}): ${branchMeta?.reason ?? matchedNode.comment}`
    : `${matchedNode.moveNumber}${matchedNode.turn === 'w' ? '.' : '...'}${
        matchedNode.san
      } — Correct! ${matchedNode.comment}`;

  return {
    ...state,
    paths: updatedPaths,
    pathIndex: updatedPathIndex,
    stepIndex: nextStep,
    fen: matchedNode.fen,
    lastMove: { from: matchedNode.from, to: matchedNode.to },
    activeLineId: lineId,
    activeLineName: lineName,
    activeEco: eco,
    activeBranchLabel: branchLabel,
    history: [...state.history, historyEntry],
    hintLevel: 0,
    attemptsOnStep: 0,
    correctInSession:
      matchedNode.turn === 'b'
        ? state.correctInSession + (firstTry ? 1 : 0)
        : state.correctInSession,
    streak:
      matchedNode.turn === 'b'
        ? firstTry
          ? state.streak + 1
          : state.streak
        : state.streak,
    feedback: isCompleted
      ? 'completed'
      : branched
        ? 'branched'
        : matchedNode.turn === 'w'
          ? 'waiting_for_user'
          : 'correct',
    feedbackMessage: isCompleted
      ? `Line complete! ${matchedNode.comment}`
      : matchedNode.turn === 'w'
        ? `${
            branched
              ? `Switched to ${lineName.split(':')[0]} via ${matchedNode.moveNumber}. ${matchedNode.san}.`
              : `White played ${matchedNode.moveNumber}. ${matchedNode.san}.`
          } ${
            nextTurnIsBranch
              ? `Branch point: ${nextBranches.length} Black lines available.`
              : 'Find Black’s reply.'
          }`
        : prefixText,
  };
}

export function advanceOpponentTurn(state: TrainerState): TrainerState {
  const path = getActiveDrillPath(state);
  if (!path) return state;

  if (state.stepIndex >= path.nodes.length) {
    return {
      ...state,
      feedback: 'completed',
      feedbackMessage: `Line mastered! You completed ${state.activeLineName} (${state.activeBranchLabel}).`,
    };
  }

  const node = path.nodes[state.stepIndex];
  if (node.turn !== 'w') {
    const branches = getCurrentBranches(state);
    return {
      ...state,
      feedback: 'waiting_for_user',
      feedbackMessage:
        branches.length > 1
          ? `Branch point (${branches.length} lines): choose or play Black’s French Defence response.`
          : 'Your turn (Black): find the French Defence move.',
    };
  }

  const branchesHere = getCurrentBranches(state);
  return applyMatchedMoveToState(
    state,
    node,
    state.paths,
    state.pathIndex,
    false,
    undefined,
    branchesHere
  );
}

export function submitUserTrainerMove(
  state: TrainerState,
  from: string,
  to: string,
  promotion: 'q' | 'r' | 'b' | 'n' = 'q'
): TrainerState {
  const path = getActiveDrillPath(state);
  if (!path || state.stepIndex >= path.nodes.length) return state;

  const expected = path.nodes[state.stepIndex];
  if (expected.turn !== 'b') return state;

  const chess = new Chess(state.fen);
  let playedMove;
  try {
    playedMove = chess.move({ from, to, promotion });
  } catch {
    return state;
  }
  if (!playedMove) return state;

  // 1. Exact match on active target path
  if (playedMove.san === expected.san) {
    return applyMatchedMoveToState(
      state,
      expected,
      state.paths,
      state.pathIndex,
      false
    );
  }

  // 2. Match sibling path within currently selected paths
  const altPathIdx = state.paths.findIndex((p) => {
    if (p.nodes.length <= state.stepIndex) return false;
    if (p.nodes[state.stepIndex].san !== playedMove.san) return false;
    for (let i = 0; i < state.stepIndex; i++) {
      if (p.nodes[i].san !== path.nodes[i].san) return false;
    }
    return true;
  });

  if (altPathIdx !== -1) {
    const matchedAlt = state.paths[altPathIdx].nodes[state.stepIndex];
    const altPath = state.paths[altPathIdx];
    return applyMatchedMoveToState(
      state,
      matchedAlt,
      state.paths,
      altPathIdx,
      true,
      {
        lineId: altPath.lineId,
        lineName: altPath.lineName,
        eco: altPath.eco,
        label: altPath.label,
        reason: deriveBranchReason(matchedAlt, FRENCH_LINES.find((l) => l.id === altPath.lineId) ?? FRENCH_LINES[0]),
      }
    );
  }

  // 3. Cross-line repertoire branching! Check ALL French Defence lines at state.fen
  if (state.allowCrossLineBranching) {
    const allBranches = getBranchesAtFen(state.fen, state.activeLineId, expected.san);
    const matchedBranch = allBranches.find((b) => b.san === playedMove.san);
    if (matchedBranch) {
      const spliced = buildSplicedDrillPath(state.history, matchedBranch);
      const nextPaths = [...state.paths];
      nextPaths[state.pathIndex] = spliced;
      return applyMatchedMoveToState(
        state,
        matchedBranch.targetNode,
        nextPaths,
        state.pathIndex,
        true,
        {
          lineId: matchedBranch.lineId,
          lineName: matchedBranch.lineName,
          eco: matchedBranch.eco,
          label: matchedBranch.title,
          reason: matchedBranch.reason,
        },
        allBranches
      );
    }
  }

  // Wrong move: keep fen unchanged so user can try again
  return {
    ...state,
    attemptsOnStep: state.attemptsOnStep + 1,
    mistakesInSession: state.mistakesInSession + 1,
    streak: 0,
    feedback: 'incorrect',
    feedbackMessage: `${playedMove.san} is not a French Defence repertoire move here. Try again, pick a branch option, or use a hint.`,
  };
}

/**
 * Lets the player explicitly steer into any available branch (for either Black or White!)
 * at the current position.
 */
export function selectTrainerBranch(state: TrainerState, san: string): TrainerState {
  const branches = getCurrentBranches(state);
  const chosen = branches.find((b) => b.san === san);
  if (!chosen) return state;

  const spliced = buildSplicedDrillPath(state.history, chosen);
  const nextPaths = [...state.paths];
  nextPaths[state.pathIndex] = spliced;

  const isSwitching = chosen.lineId !== state.activeLineId || !chosen.isCurrentTarget;

  return applyMatchedMoveToState(
    state,
    chosen.targetNode,
    nextPaths,
    state.pathIndex,
    isSwitching,
    {
      lineId: chosen.lineId,
      lineName: chosen.lineName,
      eco: chosen.eco,
      label: chosen.title,
      reason: chosen.reason,
    },
    branches
  );
}

/**
 * Rewinds the trainer back to the board state immediately BEFORE `historyIndex`
 * so the learner can branch into a different White or Black continuation.
 */
export function rewindTrainerToStep(
  state: TrainerState,
  historyIndex: number
): TrainerState {
  if (historyIndex < 0 || historyIndex >= state.history.length) return state;

  const targetStep = state.history[historyIndex];
  const keptHistory = state.history.slice(0, historyIndex);
  const prevStep = keptHistory[keptHistory.length - 1];
  const branches = getBranchesAtFen(targetStep.fenBefore, state.activeLineId);

  return {
    ...state,
    stepIndex: historyIndex,
    fen: targetStep.fenBefore,
    lastMove: prevStep ? { from: prevStep.from, to: prevStep.to } : null,
    history: keptHistory,
    hintLevel: 0,
    attemptsOnStep: 0,
    feedback: targetStep.turn === 'w' ? 'opponent_moving' : 'waiting_for_user',
    feedbackMessage:
      branches.length > 1
        ? `Rewound to branch point (${branches.length} lines available). Pick a branch below or play a move.`
        : `Rewound to move ${targetStep.moveNumber}${targetStep.turn === 'w' ? '.' : '...'}.`,
  };
}

export function requestTrainerHint(state: TrainerState): TrainerState {
  const expected = getExpectedNode(state);
  if (!expected || expected.turn !== 'b') return state;

  const nextHintLevel: 1 | 2 = state.hintLevel === 0 ? 1 : 2;
  const msg =
    nextHintLevel === 1
      ? `Hint: Look at the piece on ${expected.from.toUpperCase()}. ${expected.planTitle ? `Theme: ${expected.planTitle}.` : ''}`
      : `Solution arrow shown: Play ${expected.moveNumber}...${expected.san}. ${expected.comment}`;

  return {
    ...state,
    hintLevel: nextHintLevel,
    feedback: 'hint_shown',
    feedbackMessage: msg,
  };
}
