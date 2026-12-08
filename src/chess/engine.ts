import { Chess, Move, PieceSymbol, Color } from 'chess.js';
import { lookupBookMove } from './repertoire';
import type {
  BoardArrow,
  CandidateMoveOption,
  MoveClassification,
} from './types';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 = index 0 .. rank 1 = index 7)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 4, 4, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 12, 15, 15, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 8, 8, 12, 12, 8, 8, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [8, 14, 14, 14, 14, 14, 14, 8],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 4, 8, 8, 4, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const KING_END_PST = [
  [-50, -40, -30, -20, -20, -30, -40, -50],
  [-30, -20, -10, 0, 0, -10, -20, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -30, 0, 0, 0, 0, -30, -30],
  [-50, -30, -30, -30, -30, -30, -30, -50],
];

/**
 * Static evaluation in centipawns from White's perspective (+ = White better, - = Black better).
 */
export function evaluatePosition(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -29000 : 29000;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
    return 0;
  }

  const board = chess.board();
  let score = 0;
  let nonPawnMaterial = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  const whitePawnsPerFile = new Array(8).fill(0);
  const blackPawnsPerFile = new Array(8).fill(0);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      if (piece.type !== 'p' && piece.type !== 'k') {
        nonPawnMaterial += PIECE_VALUES[piece.type];
      }
      if (piece.type === 'b') {
        if (piece.color === 'w') whiteBishops++;
        else blackBishops++;
      }
      if (piece.type === 'p') {
        if (piece.color === 'w') whitePawnsPerFile[c]++;
        else blackPawnsPerFile[c]++;
      }
    }
  }

  const isEndgame = nonPawnMaterial < 2600;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      const pstRow = piece.color === 'w' ? r : 7 - r;
      let pstValue = 0;

      switch (piece.type) {
        case 'p':
          pstValue = PAWN_PST[pstRow][c];
          break;
        case 'n':
          pstValue = KNIGHT_PST[pstRow][c];
          break;
        case 'b':
          pstValue = BISHOP_PST[pstRow][c];
          break;
        case 'r':
          pstValue = ROOK_PST[pstRow][c];
          // Open / semi-open file bonus
          if (piece.color === 'w') {
            if (whitePawnsPerFile[c] === 0) {
              pstValue += blackPawnsPerFile[c] === 0 ? 18 : 10;
            }
          } else {
            if (blackPawnsPerFile[c] === 0) {
              pstValue += whitePawnsPerFile[c] === 0 ? 18 : 10;
            }
          }
          break;
        case 'q':
          pstValue = QUEEN_PST[pstRow][c];
          break;
        case 'k':
          pstValue = isEndgame
            ? KING_END_PST[pstRow][c]
            : KING_MID_PST[pstRow][c];
          break;
      }

      const total = PIECE_VALUES[piece.type] + pstValue;
      score += piece.color === 'w' ? total : -total;
    }
  }

  // Bishop pair bonus
  if (whiteBishops >= 2) score += 30;
  if (blackBishops >= 2) score -= 30;

  // Doubled & isolated pawn heuristics
  for (let c = 0; c < 8; c++) {
    if (whitePawnsPerFile[c] > 1) score -= 14 * (whitePawnsPerFile[c] - 1);
    if (blackPawnsPerFile[c] > 1) score += 14 * (blackPawnsPerFile[c] - 1);

    const wLeft = c > 0 ? whitePawnsPerFile[c - 1] : 0;
    const wRight = c < 7 ? whitePawnsPerFile[c + 1] : 0;
    if (whitePawnsPerFile[c] > 0 && wLeft === 0 && wRight === 0) score -= 12;

    const bLeft = c > 0 ? blackPawnsPerFile[c - 1] : 0;
    const bRight = c < 7 ? blackPawnsPerFile[c + 1] : 0;
    if (blackPawnsPerFile[c] > 0 && bLeft === 0 && bRight === 0) score += 12;
  }

  // Subtle tempo bonus for side to move
  score += chess.turn() === 'w' ? 8 : -8;

  return score;
}

function scoreMoveOrder(move: Move): number {
  let order = 0;
  if (move.captured) {
    order += 1000 + PIECE_VALUES[move.captured] * 10 - PIECE_VALUES[move.piece];
  }
  if (move.promotion) {
    order += 900 + PIECE_VALUES[move.promotion];
  }
  if (move.san.includes('+')) {
    order += 250;
  }
  if (move.san === 'O-O' || move.san === 'O-O-O') {
    order += 120;
  }
  if (['d4', 'd5', 'e4', 'e5', 'c5', 'c4', 'f6'].includes(move.to)) {
    order += 30;
  }
  return order;
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizing: boolean,
  qDepth: number
): number {
  const standPat = evaluatePosition(chess);
  if (qDepth <= 0) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    const captures = chess
      .moves({ verbose: true })
      .filter((m) => m.captured || m.promotion)
      .sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a))
      .slice(0, 3);

    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, false, qDepth - 1);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;

    const captures = chess
      .moves({ verbose: true })
      .filter((m) => m.captured || m.promotion)
      .sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a))
      .slice(0, 3);

    for (const move of captures) {
      chess.move(move);
      const score = quiescence(chess, alpha, beta, true, qDepth - 1);
      chess.undo();
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

interface SearchResult {
  score: number;
  pv: string[];
}

function alphaBeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  plyFromRoot: number
): SearchResult {
  if (chess.isCheckmate()) {
    const mateScore = chess.turn() === 'w' ? -29000 + plyFromRoot : 29000 - plyFromRoot;
    return { score: mateScore, pv: [] };
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
    return { score: 0, pv: [] };
  }
  if (depth <= 0) {
    return {
      score: quiescence(chess, alpha, beta, maximizing, 1),
      pv: [],
    };
  }

  const moves = chess
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a))
    .slice(0, 8);

  if (moves.length === 0) {
    return { score: evaluatePosition(chess), pv: [] };
  }

  let bestPv: string[] = [];

  if (maximizing) {
    let bestScore = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const child = alphaBeta(chess, depth - 1, alpha, beta, false, plyFromRoot + 1);
      chess.undo();

      if (child.score > bestScore) {
        bestScore = child.score;
        bestPv = [move.san, ...child.pv];
      }
      if (bestScore > alpha) alpha = bestScore;
      if (alpha >= beta) break;
    }
    return { score: bestScore, pv: bestPv };
  } else {
    let bestScore = Infinity;
    for (const move of moves) {
      chess.move(move);
      const child = alphaBeta(chess, depth - 1, alpha, beta, true, plyFromRoot + 1);
      chess.undo();

      if (child.score < bestScore) {
        bestScore = child.score;
        bestPv = [move.san, ...child.pv];
      }
      if (bestScore < beta) beta = bestScore;
      if (alpha >= beta) break;
    }
    return { score: bestScore, pv: bestPv };
  }
}

function describeMoveOption(
  fenBefore: string,
  move: Move,
  evalCp: number,
  pv: string[]
): { reason: string; tags: string[] } {
  const tags: string[] = [];
  const reasons: string[] = [];
  const chessBefore = new Chess(fenBefore);
  const boardBefore = chessBefore.board();
  const isFrenchStructure = isFrenchPawnChain(boardBefore);

  // Check if book move
  const book = lookupBookMove(fenBefore, move.san);
  if (book.isBook) {
    tags.push('Book Theory');
  }

  // Mate check
  if (Math.abs(evalCp) > 25000) {
    tags.push('Forced Mate');
    reasons.push('Forces checkmate along the principal variation.');
  } else if (move.san.includes('#')) {
    tags.push('Checkmate');
    reasons.push('Delivers immediate checkmate.');
  } else if (move.san.includes('+')) {
    tags.push('Check');
    reasons.push('Gives check with tempo.');
  }

  // Captures
  if (move.captured) {
    const capturedName = pieceFullName(move.captured);
    const valDiff = PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
    if (valDiff >= 100) {
      tags.push('Wins Material');
      reasons.push(`Captures the ${capturedName} on ${move.to} for a decisive gain.`);
    } else {
      tags.push('Capture');
      reasons.push(`Captures on ${move.to} (${move.san}), resolving piece or pawn tension.`);
    }
  }

  // Castling
  if (move.san === 'O-O' || move.san === 'O-O-O') {
    tags.push('King Safety');
    reasons.push(
      `Castles ${move.san === 'O-O' ? 'kingside' : 'queenside'} to safeguard the king and connect rooks.`
    );
  }

  // French Defence thematic motifs
  if (move.color === 'b') {
    if (move.piece === 'p' && move.to === 'c5' && isFrenchStructure) {
      tags.push('Chain Break (...c5)');
      reasons.push('Attacks the d4 base of White’s pawn chain, the signature French counterstrike.');
    } else if (move.piece === 'p' && move.to === 'f6' && isFrenchStructure) {
      tags.push('Counter-Break (...f6)');
      reasons.push('Undermines White’s e5 outpost and opens the f-file for Black’s rook.');
    } else if (move.piece === 'b' && move.from === 'f8' && move.to === 'b4') {
      tags.push('Winawer Pin');
      reasons.push('Pins the c3 knight to exert indirect pressure on e4.');
    } else if (move.piece === 'b' && move.from === 'c8' && (move.to === 'd7' || move.to === 'b5' || move.to === 'f5' || move.to === 'g4')) {
      tags.push('Activates c8 Bishop');
      reasons.push(`Develops or trades Black’s traditionally cramped light-squared bishop via ${move.to}.`);
    } else if (move.piece === 'n' && move.from === 'g8' && move.to === 'h6') {
      tags.push('Knight Reroute');
      reasons.push('Routes the knight via h6 toward f5 to target d4 without blocking the f8 bishop.');
    } else if (move.piece === 'q' && move.to === 'b6') {
      tags.push('d4/b2 Pressure');
      reasons.push('Pressures both d4 and b2 simultaneously, tying down White’s queenside.');
    }
  } else {
    if (move.piece === 'p' && move.to === 'e5' && isFrenchStructure) {
      tags.push('Space Gain');
      reasons.push('Claims kingside space and fixes the pawn chain, cramping Black’s f8/g8 pieces.');
    } else if (move.piece === 'p' && move.to === 'c3' && isFrenchStructure) {
      tags.push('Chain Support');
      reasons.push('Reinforces the d4 base so White keeps a pawn on d4 after ...cxd4.');
    }
  }

  // Fallback general chess principles
  if (reasons.length === 0) {
    if (['n', 'b'].includes(move.piece) && (move.from.endsWith('1') || move.from.endsWith('8'))) {
      tags.push('Development');
      reasons.push(`Develops the ${pieceFullName(move.piece)} toward active central squares (${move.to}).`);
    } else if (move.piece === 'r') {
      tags.push('Rook Activity');
      reasons.push(`Centralizes or activates the rook on the ${move.to[0]}-file.`);
    } else if (['d4', 'd5', 'e4', 'e5', 'c4', 'c5'].includes(move.to)) {
      tags.push('Center Control');
      reasons.push(`Contests key central squares around ${move.to}.`);
    } else {
      tags.push('Positional');
      reasons.push(`Improves piece coordination and maintains solid structure.`);
    }
  }

  if (book.bookComment && book.isBook) {
    reasons[0] = book.bookComment;
  }

  return {
    reason: reasons.slice(0, 2).join(' '),
    tags: tags.slice(0, 3),
  };
}

function isFrenchPawnChain(board: ReturnType<Chess['board']>): boolean {
  // Check if e6/d5 or e5/d4 structure resembles French
  const e6 = board[2][4]; // row 2 = rank 6, col 4 = e
  const d5 = board[3][3]; // row 3 = rank 5, col 3 = d
  return (e6?.type === 'p' && e6.color === 'b') || (d5?.type === 'p' && d5.color === 'b');
}

function pieceFullName(p: PieceSymbol): string {
  switch (p) {
    case 'p':
      return 'pawn';
    case 'n':
      return 'knight';
    case 'b':
      return 'bishop';
    case 'r':
      return 'rook';
    case 'q':
      return 'queen';
    case 'k':
      return 'king';
  }
}

export function findTopMoves(
  fen: string,
  count = 3,
  depth = 2
): { evalCp: number; options: CandidateMoveOption[] } {
  const chess = new Chess(fen);
  const turn = chess.turn();
  const maximizing = turn === 'w';
  const legalMoves = chess.moves({ verbose: true });

  if (legalMoves.length === 0) {
    return {
      evalCp: evaluatePosition(chess),
      options: [],
    };
  }

  // Fast 1-ply pre-ranking so tactical checks/captures and strong positional moves rise to the top
  const preRanked = legalMoves
    .map((move) => {
      chess.move(move);
      const quickEval = evaluatePosition(chess);
      chess.undo();
      const orderBoost = scoreMoveOrder(move);
      return {
        move,
        rankKey: maximizing ? quickEval + orderBoost : -quickEval + orderBoost,
      };
    })
    .sort((a, b) => b.rankKey - a.rankKey)
    .slice(0, Math.max(count + 2, 8));

  const rawScored: Array<{
    move: Move;
    score: number;
    pv: string[];
    mateIn?: number;
  }> = [];

  for (const { move } of preRanked) {
    chess.move(move);
    const res = alphaBeta(chess, depth - 1, -Infinity, Infinity, !maximizing, 1);
    chess.undo();

    const pv = [move.san, ...res.pv];
    const mateIn =
      Math.abs(res.score) > 25000
        ? Math.max(1, Math.ceil((29000 - Math.abs(res.score)) / 2)) * (res.score > 0 ? 1 : -1)
        : undefined;

    rawScored.push({
      move,
      score: res.score,
      pv,
      mateIn,
    });
  }

  rawScored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));

  const top = rawScored.slice(0, count);
  const options: CandidateMoveOption[] = top.map(({ move, score, pv, mateIn }) => {
    const { reason, tags } = describeMoveOption(fen, move, score, pv);
    return {
      san: move.san,
      from: move.from,
      to: move.to,
      uci: `${move.from}${move.to}${move.promotion ?? ''}`,
      evalCp: score,
      mateIn,
      pv,
      reason,
      tags,
    };
  });

  const bestEval = options[0]?.evalCp ?? evaluatePosition(chess);
  return {
    evalCp: bestEval,
    options,
  };
}

export function classifyMove(
  cpLoss: number,
  isBook: boolean,
  isBestMove: boolean
): MoveClassification {
  if (isBook) return 'Book';
  if (isBestMove || cpLoss <= 10) return 'Best';
  if (cpLoss <= 30) return 'Excellent';
  if (cpLoss <= 65) return 'Good';
  if (cpLoss <= 130) return 'Inaccuracy';
  if (cpLoss <= 260) return 'Mistake';
  return 'Blunder';
}

export function computeAccuracyFromCpLosses(cpLosses: number[]): number {
  if (cpLosses.length === 0) return 100;
  const scores = cpLosses.map((loss) => {
    const clamped = Math.max(0, Math.min(loss, 800));
    return 103.1668 * Math.exp(-0.004 * clamped) - 3.1668;
  });
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.max(0, Math.min(100, Math.round(avg)));
}

export function formatEval(evalCp: number): string {
  if (Math.abs(evalCp) > 25000) {
    const plies = Math.max(1, 29000 - Math.abs(evalCp));
    const moves = Math.ceil(plies / 2);
    return evalCp > 0 ? `M${moves}` : `-M${moves}`;
  }
  const pawns = evalCp / 100;
  const sign = pawns > 0.04 ? '+' : pawns < -0.04 ? '' : '';
  return `${sign}${pawns.toFixed(1)}`;
}

export function buildPlyExplanationAndArrows(params: {
  fenBefore: string;
  playedSan: string;
  playedFrom: string;
  playedTo: string;
  turn: Color;
  classification: MoveClassification;
  cpLoss: number;
  isBook: boolean;
  bookName?: string;
  bookComment?: string;
  options: CandidateMoveOption[];
}): { explanation: string; arrows: BoardArrow[] } {
  const {
    playedSan,
    playedFrom,
    playedTo,
    turn,
    classification,
    cpLoss,
    isBook,
    bookName,
    bookComment,
    options,
  } = params;

  const best = options[0];
  const arrows: BoardArrow[] = [];
  const sideLabel = turn === 'w' ? 'White' : 'Black';

  if (isBook) {
    arrows.push({ from: playedFrom, to: playedTo, color: 'green' });
    const otherBookOptions = options
      .filter((o) => o.san !== playedSan)
      .slice(0, 2)
      .map((o) => o.san);
    const altText =
      otherBookOptions.length > 0
        ? ` Other strong options here were ${otherBookOptions.join(' and ')}.`
        : '';
    return {
      explanation:
        bookComment ??
        `${playedSan} is established French Defence theory (${bookName ?? 'Main Line'}).${altText}`,
      arrows,
    };
  }

  if (classification === 'Best' || classification === 'Excellent') {
    arrows.push({ from: playedFrom, to: playedTo, color: 'green' });
    const playedOpt = options.find((o) => o.san === playedSan) ?? best;
    const alt = options.find((o) => o.san !== playedSan);
    const altNote = alt
      ? ` Alternative option: ${alt.san} (${formatEval(alt.evalCp)} — ${alt.reason})`
      : '';
    return {
      explanation: `${playedSan} is ${classification === 'Best' ? 'the engine’s top choice' : 'a very strong move'}. ${playedOpt?.reason ?? ''}${altNote}`,
      arrows,
    };
  }

  if (classification === 'Good') {
    arrows.push({ from: playedFrom, to: playedTo, color: 'blue' });
    if (best && best.san !== playedSan) {
      arrows.push({ from: best.from, to: best.to, color: 'green' });
    }
    return {
      explanation: `${playedSan} is playable, though ${best ? `${best.san} (${formatEval(best.evalCp)})` : 'another move'} offered slightly better coordination. ${best?.reason ?? ''}`,
      arrows,
    };
  }

  // Inaccuracy, Mistake, or Blunder
  arrows.push({ from: playedFrom, to: playedTo, color: 'red' });
  if (best && best.san !== playedSan) {
    arrows.push({ from: best.from, to: best.to, color: 'green' });
  }

  const lossPawns = (cpLoss / 100).toFixed(1);
  const severityWord =
    classification === 'Blunder'
      ? 'a costly blunder'
      : classification === 'Mistake'
        ? 'a mistake'
        : 'an inaccuracy';

  const bestSummary = best
    ? `The strongest option was ${best.san} (${formatEval(best.evalCp)}): ${best.reason}`
    : '';
  const secondOption = options.find((o) => o.san !== playedSan && o.san !== best?.san);
  const secondSummary = secondOption
    ? ` Another sound choice was ${secondOption.san} (${formatEval(secondOption.evalCp)}).`
    : '';

  return {
    explanation: `${sideLabel}’s ${playedSan} is ${severityWord} (loses ~${lossPawns} pawns of advantage). ${bestSummary}${secondSummary}`,
    arrows,
  };
}
