import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  FlipVertical2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { FRENCH_LINES, getMainLineNodes, getPathToNode } from '../chess/repertoire';
import type { FrenchLine, MoveNode, VariationCategory } from '../chess/types';
import { BoardTheme, ChessBoard } from './ChessBoard';
import { EvalBar } from './EvalBar';

const CATEGORIES: Array<'All' | VariationCategory> = [
  'All',
  'Winawer',
  'Classical',
  'Advance',
  'Tarrasch',
  'Rubinstein',
  'Exchange',
  'Sidelines',
];

interface LinesExplorerProps {
  boardTheme: BoardTheme;
  onChangeBoardTheme: (t: BoardTheme) => void;
  onStartDrillLine: (lineId: string) => void;
}

export const LinesExplorer: React.FC<LinesExplorerProps> = ({
  boardTheme,
  onChangeBoardTheme,
  onStartDrillLine,
}) => {
  const [category, setCategory] = useState<'All' | VariationCategory>('All');
  const [selectedLineId, setSelectedLineId] = useState<string>(FRENCH_LINES[0].id);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(() => {
    const initialNodes = getMainLineNodes(FRENCH_LINES[0]);
    return initialNodes[Math.min(5, initialNodes.length - 1)]?.id ?? null;
  });
  const [orientation, setOrientation] = useState<'w' | 'b'>('b');
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);

  // Sandbox override when user moves freely on the board off-tree
  const [sandboxFen, setSandboxFen] = useState<string | null>(null);
  const [sandboxLastMove, setSandboxLastMove] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [sandboxNote, setSandboxNote] = useState<string | null>(null);

  const filteredLines = useMemo(() => {
    if (category === 'All') return FRENCH_LINES;
    return FRENCH_LINES.filter((l) => l.variation === category);
  }, [category]);

  const activeLine: FrenchLine = useMemo(
    () => FRENCH_LINES.find((l) => l.id === selectedLineId) ?? FRENCH_LINES[0],
    [selectedLineId]
  );

  const activeNode: MoveNode | null = useMemo(() => {
    if (!activeNodeId) return null;
    return activeLine.nodeMap[activeNodeId] ?? null;
  }, [activeLine, activeNodeId]);

  const activePath = useMemo(() => {
    if (!activeNodeId) return [];
    return getPathToNode(activeLine, activeNodeId);
  }, [activeLine, activeNodeId]);

  const mainLineNodes = useMemo(() => getMainLineNodes(activeLine), [activeLine]);

  const selectLine = (line: FrenchLine) => {
    setSelectedLineId(line.id);
    const initialNodes = getMainLineNodes(line);
    const defaultNode = initialNodes[Math.min(5, initialNodes.length - 1)] ?? null;
    setActiveNodeId(defaultNode?.id ?? null);
    setSandboxFen(null);
    setSandboxLastMove(null);
    setSandboxNote(null);
    setIsAutoPlaying(false);
  };

  const jumpToNode = (nodeId: string | null) => {
    setActiveNodeId(nodeId);
    setSandboxFen(null);
    setSandboxLastMove(null);
    setSandboxNote(null);
  };

  const stepPrev = () => {
    setIsAutoPlaying(false);
    if (sandboxFen) {
      setSandboxFen(null);
      setSandboxLastMove(null);
      setSandboxNote(null);
      return;
    }
    if (!activeNode) return;
    jumpToNode(activeNode.parentId);
  };

  const stepNext = () => {
    if (sandboxFen) {
      setSandboxFen(null);
      setSandboxLastMove(null);
      setSandboxNote(null);
    }
    if (!activeNode) {
      const first = activeLine.rootMoves[0];
      if (first) jumpToNode(first.id);
      return;
    }
    const nextMain =
      activeNode.children.find((c) => !c.isSideline) ?? activeNode.children[0];
    if (nextMain) {
      jumpToNode(nextMain.id);
    } else {
      setIsAutoPlaying(false);
    }
  };

  const stepStart = () => {
    setIsAutoPlaying(false);
    jumpToNode(null);
  };

  const stepEnd = () => {
    setIsAutoPlaying(false);
    if (!activeNode) {
      const last = mainLineNodes[mainLineNodes.length - 1];
      if (last) jumpToNode(last.id);
      return;
    }
    let cur: MoveNode = activeNode;
    while (cur.children.length > 0) {
      cur = cur.children.find((c) => !c.isSideline) ?? cur.children[0];
    }
    jumpToNode(cur.id);
  };

  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = window.setInterval(() => {
      setActiveNodeId((prevId) => {
        if (!prevId) {
          return activeLine.rootMoves[0]?.id ?? null;
        }
        const cur = activeLine.nodeMap[prevId];
        const next = cur?.children.find((c) => !c.isSideline) ?? cur?.children[0];
        if (!next) {
          setIsAutoPlaying(false);
          return prevId;
        }
        return next.id;
      });
    }, 1150);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, activeLine]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleBoardMove = (
    from: string,
    to: string,
    promotion: 'q' | 'r' | 'b' | 'n' = 'q'
  ) => {
    setIsAutoPlaying(false);
    const currentFen = sandboxFen ?? activeNode?.fen ?? activeLine.startingFen;
    const chess = new Chess(currentFen);
    let moveObj;
    try {
      moveObj = chess.move({ from, to, promotion });
    } catch {
      return;
    }
    if (!moveObj) return;

    if (!sandboxFen) {
      const candidateChildren = activeNode
        ? activeNode.children
        : activeLine.rootMoves;
      const matched = candidateChildren.find((c) => c.san === moveObj.san);
      if (matched) {
        jumpToNode(matched.id);
        return;
      }
    }

    setSandboxFen(chess.fen());
    setSandboxLastMove({ from: moveObj.from, to: moveObj.to });
    setSandboxNote(
      `Exploring off-book move ${moveObj.san}. Continue testing ideas on the board or return to the repertoire line.`
    );
  };

  const displayFen = sandboxFen ?? activeNode?.fen ?? activeLine.startingFen;
  const displayLastMove = sandboxFen
    ? sandboxLastMove
    : activeNode
      ? { from: activeNode.from, to: activeNode.to }
      : null;
  const displayArrows = sandboxFen ? [] : (activeNode?.arrows ?? []);
  const displayHighlights = sandboxFen ? [] : (activeNode?.highlights ?? []);
  const displayEvalCp = activeNode?.evalCp ?? 20;

  const renderBranchSequence = (startNode: MoveNode, depth = 0): React.ReactNode => {
    const seq: MoveNode[] = [];
    let cur: MoveNode | undefined = startNode;
    while (cur) {
      seq.push(cur);
      cur = cur.children.find((c) => !c.isSideline);
    }

    return (
      <div
        className={
          depth > 0
            ? 'ml-3.5 pl-3 border-l border-stone-200 my-1.5 space-y-1'
            : 'space-y-1'
        }
      >
        <div className="flex flex-wrap items-baseline gap-x-1 gap-y-1 text-sm leading-relaxed">
          {seq.map((node, idx) => {
            const isSelected = !sandboxFen && activeNodeId === node.id;
            const showNumber = node.turn === 'w' || idx === 0;
            const prefix =
              node.turn === 'w' ? `${node.moveNumber}.` : `${node.moveNumber}...`;

            const parentNode = node.parentId
              ? activeLine.nodeMap[node.parentId]
              : null;
            const siblingSidelines = parentNode
              ? parentNode.children.filter((c) => c.id !== node.id && c.isSideline)
              : [];

            return (
              <React.Fragment key={node.id}>
                <button
                  type="button"
                  onClick={() => {
                    setIsAutoPlaying(false);
                    jumpToNode(node.id);
                  }}
                  className={`px-1.5 py-0.5 rounded font-mono-tabular text-[13px] transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#1B4332] text-white font-semibold'
                      : 'text-stone-800 hover:bg-stone-200/75'
                  }`}
                >
                  {showNumber && (
                    <span
                      className={`mr-0.5 ${isSelected ? 'text-stone-200' : 'text-stone-400'}`}
                    >
                      {prefix}
                    </span>
                  )}
                  {node.san}
                </button>

                {siblingSidelines.length > 0 && (
                  <div className="w-full basis-full">
                    {siblingSidelines.map((side) => (
                      <div key={side.id} className="text-xs text-stone-600">
                        <span className="text-[11px] font-medium text-stone-500 ml-3.5">
                          Sideline{side.planTitle ? ` · ${side.planTitle}` : ''}
                        </span>
                        {renderBranchSequence(side, depth + 1)}
                      </div>
                    ))}
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4" data-testid="lines-explorer">
      {/* Compact Studio Title & Category Filter Strip */}
      <section className="bg-white border border-stone-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-stone-900">
            French Defence Repertoire Lines
          </h1>
          <p className="text-xs sm:text-sm text-stone-600">
            Step through theory, inspect plan arrows, or play any move on the board to explore.
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg"
          role="tablist"
          aria-label="Filter variations by category"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* 3-Column Above-the-Fold Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1 (3 cols): Repertoire Line Selector */}
        <aside className="lg:col-span-3 bg-white border border-stone-200 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between px-1 pb-1 border-b border-stone-100">
            <span className="text-xs font-semibold text-stone-800">
              Variations ({filteredLines.length})
            </span>
            <span className="text-[11px] text-stone-500">ECO C00–C19</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5 max-h-[320px] lg:max-h-[590px] overflow-y-auto studio-scroll pr-0.5">
            {filteredLines.map((line) => {
              const isSelected = line.id === activeLine.id;
              const mainLen = getMainLineNodes(line).length;
              return (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => selectLine(line)}
                  className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer space-y-1 ${
                    isSelected
                      ? 'border-[#1B4332] bg-[#1B4332]/[0.06]'
                      : 'border-stone-200 bg-white hover:bg-stone-50'
                  }`}
                >
                  <div className="text-[13px] font-semibold text-stone-900 leading-snug">
                    {line.name}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-stone-500 font-mono-tabular">
                    <span>{line.eco}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans">{line.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span>{Math.ceil(mainLen / 2)}m</span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Column 2 (5 cols): Interactive Board Stage + EvalBar + Controls */}
        <section className="lg:col-span-5 bg-white border border-stone-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs text-stone-600 flex items-center gap-2">
              <span className="font-medium text-stone-900">
                {activePath.length > 0
                  ? `Move ${activePath[activePath.length - 1].moveNumber}${
                      activePath[activePath.length - 1].turn === 'w' ? '.' : '...'
                    }${activePath[activePath.length - 1].san}`
                  : 'Starting Position'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {new Chess(displayFen).turn() === 'w' ? 'White to move' : 'Black to move'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="lines-board-theme" className="text-xs text-stone-500">
                Board:
              </label>
              <select
                id="lines-board-theme"
                value={boardTheme}
                onChange={(e) => onChangeBoardTheme(e.target.value as BoardTheme)}
                className="text-xs border border-stone-200 rounded-md px-2 py-1 bg-white text-stone-800 cursor-pointer"
              >
                <option value="sage">Tournament Sage</option>
                <option value="walnut">Classic Walnut</option>
              </select>
            </div>
          </div>

          <div className="flex items-stretch gap-2.5 w-full max-w-[500px] mx-auto">
            <EvalBar evalCp={displayEvalCp} orientation={orientation} />
            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={displayFen}
                orientation={orientation}
                interactive={true}
                lastMove={displayLastMove}
                arrows={displayArrows}
                highlights={displayHighlights}
                theme={boardTheme}
                onMove={handleBoardMove}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 max-w-[500px] mx-auto">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={stepStart}
                aria-label="Go to starting position"
                className="p-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={stepPrev}
                aria-label="Previous move"
                className="p-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsAutoPlaying((v) => !v)}
                aria-label={isAutoPlaying ? 'Pause auto-play' : 'Auto-play line'}
                className="px-2.5 py-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isAutoPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Auto-Play
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={stepNext}
                aria-label="Next move"
                className="p-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={stepEnd}
                aria-label="Go to end of line"
                className="p-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {sandboxFen && (
                <button
                  type="button"
                  onClick={() => jumpToNode(activeNodeId)}
                  className="px-2.5 py-1.5 rounded-md border border-amber-300 bg-amber-50 text-amber-900 text-xs font-medium flex items-center gap-1 hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'b' ? 'w' : 'b'))}
                className="px-2.5 py-2 rounded-md border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FlipVertical2 className="w-3.5 h-3.5" />
                Flip
              </button>
            </div>
          </div>
        </section>

        {/* Column 3 (4 cols): Commentary + Branching Variation Tree */}
        <section className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-stone-500 font-medium">
                  {activeLine.eco} · {activeLine.variation} Variation
                </div>
                <h2 className="text-base font-semibold text-stone-900 mt-0.5">
                  {sandboxNote
                    ? 'Sandbox Exploration'
                    : activeNode?.planTitle ?? activeLine.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onStartDrillLine(activeLine.id)}
                className="px-3 py-1.5 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Drill This Line
              </button>
            </div>

            <p className="text-sm text-stone-700 leading-relaxed">
              {sandboxNote ?? activeNode?.comment ?? activeLine.summary}
            </p>

            <div className="pt-2 border-t border-stone-100">
              <div className="text-xs font-semibold text-stone-800 mb-1">
                Core Strategic Ideas
              </div>
              <ul className="space-y-1 text-xs text-stone-600">
                {activeLine.keyThemes.map((themeItem) => (
                  <li key={themeItem} className="flex items-start gap-1.5">
                    <span className="text-[#1B4332] font-bold leading-4">·</span>
                    <span>{themeItem}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900">
                Interactive Variation Tree
              </h3>
              <span className="text-[11px] text-stone-500">Click move or sideline</span>
            </div>

            <div className="max-h-[260px] overflow-y-auto studio-scroll pr-1">
              {activeLine.rootMoves[0] && renderBranchSequence(activeLine.rootMoves[0])}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
