import React, { useMemo, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';
import type { BoardArrow, SquareHighlight } from '../chess/types';
import { ChessPieceSvg } from './ChessPieces';

export type BoardTheme = 'sage' | 'walnut';

interface ChessBoardProps {
  fen: string;
  orientation?: 'w' | 'b';
  interactive?: boolean;
  allowedColor?: 'w' | 'b' | 'both';
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  highlights?: SquareHighlight[];
  theme?: BoardTheme;
  onMove?: (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const ARROW_STROKE: Record<BoardArrow['color'], string> = {
  green: 'rgba(21, 128, 61, 0.85)',
  blue: 'rgba(29, 78, 216, 0.82)',
  amber: 'rgba(180, 83, 9, 0.85)',
  red: 'rgba(185, 28, 28, 0.85)',
};

const HIGHLIGHT_FILL: Record<SquareHighlight['color'], string> = {
  green: 'rgba(22, 163, 74, 0.34)',
  blue: 'rgba(37, 99, 235, 0.28)',
  amber: 'rgba(217, 119, 6, 0.34)',
  red: 'rgba(220, 38, 38, 0.34)',
};

function squareToCoords(square: string, orientation: 'w' | 'b'): { x: number; y: number } {
  const fileIdx = FILES.indexOf(square[0]);
  const rankIdx = RANKS.indexOf(square[1]);
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? rankIdx : 7 - rankIdx;
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'b',
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  arrows = [],
  highlights = [],
  theme = 'sage',
  onMove,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: 'w' | 'b';
  } | null>(null);
  const dragStartRef = useRef<{ square: string; x: number; y: number } | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const boardMatrix = useMemo(() => chess.board(), [chess]);
  const inCheck = chess.inCheck();
  const turn = chess.turn();

  // Reset selection if FEN changes externally
  React.useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
  }, [fen]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !interactive) return new Set<string>();
    const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
    return new Set(moves.map((m) => m.to));
  }, [chess, selectedSquare, interactive]);

  const isColorInteractive = (pieceColor: 'w' | 'b') => {
    if (!interactive) return false;
    if (pieceColor !== turn) return false;
    if (allowedColor === 'both') return true;
    return allowedColor === pieceColor;
  };

  const attemptMove = (from: string, to: string) => {
    if (!onMove) return;
    const moves = chess.moves({ square: from as Square, verbose: true });
    const matching = moves.filter((m) => m.to === to);
    if (matching.length === 0) return;

    if (matching.some((m) => m.promotion)) {
      setPendingPromotion({ from, to, color: turn });
      return;
    }
    setSelectedSquare(null);
    onMove(from, to);
  };

  const handleSquareClick = (square: string, piece: { type: string; color: 'w' | 'b' } | null) => {
    if (!interactive) return;

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }
      if (legalTargets.has(square)) {
        attemptMove(selectedSquare, square);
        return;
      }
    }

    if (piece && isColorInteractive(piece.color)) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  };

  const handlePointerDown = (
    e: React.PointerEvent,
    square: string,
    piece: { type: string; color: 'w' | 'b' } | null
  ) => {
    if (!interactive || !piece || !isColorInteractive(piece.color)) return;
    dragStartRef.current = { square, x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start || !boardRef.current) return;

    const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (dist < 14) return; // Let click handler handle taps/clicks

    const rect = boardRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) return;

    const col = Math.floor((relX / rect.width) * 8);
    const row = Math.floor((relY / rect.height) * 8);
    const file = orientation === 'w' ? FILES[col] : FILES[7 - col];
    const rank = orientation === 'w' ? RANKS[row] : RANKS[7 - row];
    const targetSquare = `${file}${rank}`;

    if (targetSquare !== start.square) {
      const moves = chess.moves({ square: start.square as Square, verbose: true });
      if (moves.some((m) => m.to === targetSquare)) {
        attemptMove(start.square, targetSquare);
      }
    }
  };

  const orderedRows = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const orderedCols = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  const lightSquareBg = theme === 'sage' ? '#ECECD0' : '#F0D9B5';
  const darkSquareBg = theme === 'sage' ? '#5E8566' : '#B58863';
  const lightLabelColor = theme === 'sage' ? '#496850' : '#8C6239';
  const darkLabelColor = theme === 'sage' ? '#ECECD0' : '#F0D9B5';

  const highlightMap = useMemo(() => {
    const map = new Map<string, SquareHighlight['color']>();
    for (const h of highlights) {
      map.set(h.square, h.color);
    }
    return map;
  }, [highlights]);

  return (
    <div
      ref={boardRef}
      onPointerUp={handlePointerUp}
      className="relative w-full aspect-square rounded-md overflow-hidden border border-stone-300 shadow-sm select-none touch-none"
      data-testid="chess-board"
      data-fen={fen}
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {orderedRows.map((rIdx, visualRow) =>
          orderedCols.map((cIdx, visualCol) => {
            const square = `${FILES[cIdx]}${RANKS[rIdx]}`;
            const isLight = (rIdx + cIdx) % 2 === 0;
            const piece = boardMatrix[rIdx][cIdx];
            const isSelected = selectedSquare === square;
            const isLegalTarget = legalTargets.has(square);
            const isLastMove =
              lastMove && (lastMove.from === square || lastMove.to === square);
            const isKingInCheck =
              inCheck && piece?.type === 'k' && piece?.color === turn;
            const customHighlight = highlightMap.get(square);

            const showRankLabel = visualCol === 0;
            const showFileLabel = visualRow === 7;

            let bg = isLight ? lightSquareBg : darkSquareBg;
            if (isLastMove) {
              bg = isLight ? '#E7E49A' : '#A9B65B';
            }
            if (isSelected) {
              bg = '#D9C86C';
            }

            const pieceDesc = piece
              ? `${piece.color === 'w' ? 'White' : 'Black'} ${piece.type.toUpperCase()} on ${square}`
              : `Empty square ${square}`;

            return (
              <button
                key={square}
                type="button"
                data-square={square}
                aria-label={pieceDesc}
                onClick={() => handleSquareClick(square, piece)}
                onPointerDown={(e) => handlePointerDown(e, square, piece)}
                style={{ backgroundColor: bg }}
                className="relative flex items-center justify-center w-full h-full p-[6%] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1B4332] cursor-pointer"
              >
                {/* Custom Highlight Overlay */}
                {customHighlight && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: HIGHLIGHT_FILL[customHighlight] }}
                  />
                )}

                {/* King in Check Radial Glow */}
                {isKingInCheck && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(220,38,38,0.75) 0%, rgba(220,38,38,0) 72%)',
                    }}
                  />
                )}

                {/* Coordinate Labels */}
                {showRankLabel && (
                  <span
                    className="absolute top-0.5 left-1 text-[10px] font-mono-tabular font-semibold leading-none pointer-events-none"
                    style={{ color: isLight ? lightLabelColor : darkLabelColor }}
                  >
                    {RANKS[rIdx]}
                  </span>
                )}
                {showFileLabel && (
                  <span
                    className="absolute bottom-0.5 right-1 text-[10px] font-mono-tabular font-semibold leading-none pointer-events-none"
                    style={{ color: isLight ? lightLabelColor : darkLabelColor }}
                  >
                    {FILES[cIdx]}
                  </span>
                )}

                {/* Piece SVG */}
                {piece && (
                  <div className="relative z-10 w-full h-full transition-transform duration-150">
                    <ChessPieceSvg type={piece.type} color={piece.color} />
                  </div>
                )}

                {/* Legal Move Affordance */}
                {isLegalTarget && !piece && (
                  <span className="relative z-20 w-[28%] h-[28%] rounded-full bg-stone-900/25 pointer-events-none" />
                )}
                {isLegalTarget && piece && (
                  <span className="absolute inset-[5%] z-20 rounded-full border-[4px] border-stone-900/28 pointer-events-none" />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* SVG Arrow Overlay */}
      {arrows.length > 0 && (
        <svg
          viewBox="0 0 800 800"
          className="absolute inset-0 w-full h-full pointer-events-none z-30"
          aria-hidden="true"
        >
          <defs>
            {(['green', 'blue', 'amber', 'red'] as const).map((color) => (
              <marker
                key={color}
                id={`arrowhead-${color}`}
                markerWidth="4.2"
                markerHeight="4.2"
                refX="2.7"
                refY="2.1"
                orient="auto"
              >
                <polygon points="0 0, 4.2 2.1, 0 4.2" fill={ARROW_STROKE[color]} />
              </marker>
            ))}
          </defs>
          {arrows.map((arrow, idx) => {
            const p1 = squareToCoords(arrow.from, orientation);
            const p2 = squareToCoords(arrow.to, orientation);
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy);
            if (len < 1) return null;
            // Shorten start & end slightly so arrowheads land cleanly inside target square
            const ux = dx / len;
            const uy = dy / len;
            const startX = p1.x + ux * 16;
            const startY = p1.y + uy * 16;
            const endX = p2.x - ux * 20;
            const endY = p2.y - uy * 20;

            return (
              <line
                key={`${arrow.from}-${arrow.to}-${idx}`}
                x1={startX}
                y1={startY}
                x2={endX}
                y2={endY}
                stroke={ARROW_STROKE[arrow.color]}
                strokeWidth="15"
                strokeLinecap="round"
                markerEnd={`url(#arrowhead-${arrow.color})`}
              />
            );
          })}
        </svg>
      )}

      {/* Pawn Promotion Overlay */}
      {pendingPromotion && (
        <div className="absolute inset-0 z-40 bg-stone-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-lg p-4 shadow-lg flex flex-col items-center gap-3">
            <span className="text-sm font-medium text-stone-800">Choose Promotion Piece</span>
            <div className="flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-label={`Promote to ${p.toUpperCase()}`}
                  onClick={() => {
                    onMove?.(pendingPromotion.from, pendingPromotion.to, p);
                    setPendingPromotion(null);
                    setSelectedSquare(null);
                  }}
                  className="w-12 h-12 rounded-md border border-stone-200 hover:bg-stone-100 p-1.5 transition-colors cursor-pointer"
                >
                  <ChessPieceSvg type={p} color={pendingPromotion.color} />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingPromotion(null)}
              className="text-xs text-stone-500 hover:text-stone-800 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
