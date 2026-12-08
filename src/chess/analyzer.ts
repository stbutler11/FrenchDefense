import { Chess } from 'chess.js';
import {
  buildPlyExplanationAndArrows,
  classifyMove,
  computeAccuracyFromCpLosses,
  evaluatePosition,
  findTopMoves,
} from './engine';
import { lookupBookMove } from './repertoire';
import type {
  AnalyzedGame,
  AnalyzedPly,
  FrenchGameStats,
  MoveClassification,
  SamplePgnGame,
} from './types';

function emptyClassificationRecord(): Record<MoveClassification, number> {
  return {
    Book: 0,
    Best: 0,
    Excellent: 0,
    Good: 0,
    Inaccuracy: 0,
    Mistake: 0,
    Blunder: 0,
  };
}

export function cleanPgnInput(raw: string): string {
  // Trim whitespace and normalize line endings
  return raw.replace(/\r\n/g, '\n').trim();
}

export function detectFrenchVariationFromMoves(sans: string[]): {
  isFrench: boolean;
  variation: string;
} {
  if (sans.length < 2 || sans[0] !== 'e4' || sans[1] !== 'e6') {
    return { isFrench: false, variation: 'Non-French Opening' };
  }
  if (sans[2] === 'd3') {
    return { isFrench: true, variation: 'King’s Indian Attack (2. d3)' };
  }
  if (sans[2] !== 'd4' || sans[3] !== 'd5') {
    return { isFrench: true, variation: 'French Defence Sideline' };
  }
  if (sans[4] === 'e5') {
    return { isFrench: true, variation: 'Advance Variation (C02)' };
  }
  if (sans[4] === 'exd5') {
    return { isFrench: true, variation: 'Exchange Variation (C01)' };
  }
  if (sans[4] === 'Nd2') {
    if (sans[5] === 'c5') return { isFrench: true, variation: 'Tarrasch Open (C07)' };
    if (sans[5] === 'Nf6') return { isFrench: true, variation: 'Tarrasch Closed (C05)' };
    if (sans[5] === 'dxe4') return { isFrench: true, variation: 'Rubinstein vs Tarrasch (C03)' };
    return { isFrench: true, variation: 'Tarrasch Variation (C03)' };
  }
  if (sans[4] === 'Nc3') {
    if (sans[5] === 'Bb4') return { isFrench: true, variation: 'Winawer Variation (C18)' };
    if (sans[5] === 'Nf6') {
      if (sans[6] === 'Bg5') return { isFrench: true, variation: 'Classical Burn / 4. Bg5 (C14)' };
      if (sans[6] === 'e5') return { isFrench: true, variation: 'Classical Steinitz (C11)' };
      return { isFrench: true, variation: 'Classical Variation (C11)' };
    }
    if (sans[5] === 'dxe4') return { isFrench: true, variation: 'Rubinstein Variation (C10)' };
  }
  return { isFrench: true, variation: 'French Defence (C00)' };
}

export function parsePgnMovesAndHeaders(pgnText: string): {
  headers: Record<string, string>;
  moves: string[];
  verboseMoves: Array<{
    san: string;
    from: string;
    to: string;
    color: 'w' | 'b';
    piece: string;
    promotion?: string;
  }>;
} {
  const cleaned = cleanPgnInput(pgnText);
  if (!cleaned) {
    throw new Error('Please paste a valid PGN or move list before analyzing.');
  }

  const chess = new Chess();
  try {
    chess.loadPgn(cleaned, { strict: false });
  } catch {
    throw new Error(
      'Could not parse PGN. Ensure the moves use standard algebraic notation (e.g., 1. e4 e6 2. d4 d5).'
    );
  }

  const verbose = chess.history({ verbose: true });
  if (verbose.length === 0) {
    throw new Error('No legal chess moves were found in the PGN.');
  }

  return {
    headers: chess.getHeaders(),
    moves: verbose.map((m) => m.san),
    verboseMoves: verbose.map((m) => ({
      san: m.san,
      from: m.from,
      to: m.to,
      color: m.color,
      piece: m.piece,
      promotion: m.promotion,
    })),
  };
}

function analyzeSinglePly(
  replayChess: Chess,
  moveInfo: { san: string; from: string; to: string; color: 'w' | 'b'; piece: string },
  plyIndex: number,
  depth: number
): AnalyzedPly {
  const fenBefore = replayChess.fen();
  const ply = plyIndex + 1;
  const moveNumber = Math.ceil(ply / 2);

  const bookInfo = lookupBookMove(fenBefore, moveInfo.san);
  const effectiveDepth = bookInfo.isBook ? 1 : depth;
  const { evalCp: bestEvalBefore, options } = findTopMoves(
    fenBefore,
    3,
    effectiveDepth
  );

  const executed = replayChess.move(moveInfo.san);
  if (!executed) {
    throw new Error(`Illegal move "${moveInfo.san}" at ply ${ply}`);
  }
  const fenAfter = replayChess.fen();

  // Find eval of the played move from the same search perspective
  const playedOption = options.find((o) => o.san === moveInfo.san);
  let evalAfterPlayed: number;

  if (playedOption) {
    evalAfterPlayed = playedOption.evalCp;
  } else {
    // Evaluate position after played move using depth-1 search from opponent's perspective
    const afterSearch = findTopMoves(fenAfter, 1, Math.max(1, depth - 1));
    evalAfterPlayed = afterSearch.options[0]?.evalCp ?? evaluatePosition(replayChess);
  }

  const isBestMove = options[0]?.san === moveInfo.san;
  const rawLoss =
    moveInfo.color === 'w'
      ? bestEvalBefore - evalAfterPlayed
      : evalAfterPlayed - bestEvalBefore;
  const cpLoss = bookInfo.isBook ? 0 : Math.max(0, Math.round(rawLoss));

  const classification = classifyMove(cpLoss, bookInfo.isBook, isBestMove);

  const { explanation, arrows } = buildPlyExplanationAndArrows({
    fenBefore,
    playedSan: moveInfo.san,
    playedFrom: moveInfo.from,
    playedTo: moveInfo.to,
    turn: moveInfo.color,
    classification,
    cpLoss,
    isBook: bookInfo.isBook,
    bookName: bookInfo.bookName,
    bookComment: bookInfo.bookComment,
    options,
  });

  return {
    ply,
    moveNumber,
    turn: moveInfo.color,
    san: moveInfo.san,
    from: moveInfo.from,
    to: moveInfo.to,
    fenBefore,
    fenAfter,
    evalBefore: bestEvalBefore,
    evalAfter: evalAfterPlayed,
    cpLoss,
    classification,
    isBook: bookInfo.isBook,
    bookName: bookInfo.bookName,
    options,
    explanation,
    arrows,
  };
}

function finalizeAnalyzedGame(
  headers: Record<string, string>,
  sans: string[],
  plies: AnalyzedPly[]
): AnalyzedGame {
  const { isFrench, variation } = detectFrenchVariationFromMoves(sans);

  const whiteLosses: number[] = [];
  const blackLosses: number[] = [];
  const whiteSummary = emptyClassificationRecord();
  const blackSummary = emptyClassificationRecord();

  let c5BreakMove: number | null = null;
  let f6BreakMove: number | null = null;
  let lightBishopActivated = false;

  for (const p of plies) {
    if (p.turn === 'w') {
      whiteSummary[p.classification]++;
      if (!p.isBook) whiteLosses.push(p.cpLoss);
    } else {
      blackSummary[p.classification]++;
      if (!p.isBook) blackLosses.push(p.cpLoss);

      if (p.san === 'c5' && c5BreakMove === null) c5BreakMove = p.moveNumber;
      if (p.san === 'f6' && f6BreakMove === null) f6BreakMove = p.moveNumber;
      if (
        (p.from === 'c8' && p.to !== 'c8') ||
        p.san.startsWith('Bd7') ||
        p.san.startsWith('Bb5') ||
        p.san.startsWith('Bf5') ||
        p.san.startsWith('Bg4') ||
        p.san.startsWith('Ba6') ||
        p.san.startsWith('Bb7')
      ) {
        lightBishopActivated = true;
      }
    }
  }

  const frenchStats: FrenchGameStats = {
    variationDetected: variation,
    isFrenchDefence: isFrench,
    c5BreakMove,
    f6BreakMove,
    lightBishopActivated,
    whiteSummary,
    blackSummary,
  };

  return {
    id: `game-${Date.now()}`,
    white: headers.White || 'White Player',
    black: headers.Black || 'Black Player',
    event: headers.Event || 'Imported Game',
    date: headers.Date || '2026',
    result: headers.Result || '*',
    eco: headers.ECO || (isFrench ? 'C00–C19' : '—'),
    openingName: variation,
    plies,
    whiteAccuracy: computeAccuracyFromCpLosses(whiteLosses),
    blackAccuracy: computeAccuracyFromCpLosses(blackLosses),
    frenchStats,
  };
}

export function analyzeGamePgn(pgnText: string, depth = 2): AnalyzedGame {
  const { headers, moves, verboseMoves } = parsePgnMovesAndHeaders(pgnText);
  const replay = new Chess();
  const plies: AnalyzedPly[] = [];

  for (let i = 0; i < verboseMoves.length; i++) {
    plies.push(analyzeSinglePly(replay, verboseMoves[i], i, depth));
  }

  return finalizeAnalyzedGame(headers, moves, plies);
}

export async function analyzeGamePgnAsync(
  pgnText: string,
  depth = 2,
  onProgress?: (completedPlies: number, totalPlies: number) => void
): Promise<AnalyzedGame> {
  const { headers, moves, verboseMoves } = parsePgnMovesAndHeaders(pgnText);
  const replay = new Chess();
  const plies: AnalyzedPly[] = [];

  for (let i = 0; i < verboseMoves.length; i++) {
    plies.push(analyzeSinglePly(replay, verboseMoves[i], i, depth));
    if (onProgress) {
      onProgress(i + 1, verboseMoves.length);
    }
    // Yield every 3 plies so browser UI stays snappy
    if (i % 3 === 2) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  return finalizeAnalyzedGame(headers, moves, plies);
}

export const SAMPLE_PGN_GAMES: SamplePgnGame[] = [
  {
    id: 'sample-advance-club',
    title: 'Advance French: Crushing the d4 Chain',
    subtitle: 'Club Study · Black launches ...c5, ...Qb6 & ...Nh6-f5',
    eco: 'C02',
    pgn: `[Event "French Advance Model Game"]
[White "Club Master"]
[Black "French Student"]
[Result "0-1"]
[ECO "C02"]

1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. Be2 cxd4 7. cxd4 Nh6 8. Bxh6 Qxb2 9. Nbd2 gxh6 10. O-O Nxd4 11. Nxd4 Qxd4 12. Nf3 Qxd1 13. Rfxd1 Bd7 0-1`,
  },
  {
    id: 'sample-winawer-tactics',
    title: 'Winawer Clash: Spot the Missed Tactics',
    subtitle: 'Includes inaccuracies & missed forks to inspect candidate options',
    eco: 'C18',
    pgn: `[Event "Weekend Rapid"]
[White "Tactical Player"]
[Black "Winawer Explorer"]
[Result "0-1"]
[ECO "C18"]

1. e4 e6 2. d4 d5 3. Nc3 Bb4 4. e5 c5 5. a3 Bxc3+ 6. bxc3 Ne7 7. Qg4 O-O 8. Bd3 Nbc6 9. Qh5 Ng6 10. Nf3 c4 11. Be2 Qa5 12. Bd2 Qa4 13. Bd1 f6 14. exf6 Rxf6 15. Ng5 h6 16. Nh3 Bd7 17. O-O Raf8 0-1`,
  },
  {
    id: 'sample-tarrasch-f6',
    title: 'Closed Tarrasch: The ...f6 Break in Action',
    subtitle: 'Strategic game demonstrating ...Nfd7, ...c5, and ...f6',
    eco: 'C05',
    pgn: `[Event "Regional League"]
[White "Tarrasch Specialist"]
[Black "Counter-Puncher"]
[Result "0-1"]
[ECO "C05"]

1. e4 e6 2. d4 d5 3. Nd2 Nf6 4. e5 Nfd7 5. Bd3 c5 6. c3 Nc6 7. Ne2 cxd4 8. cxd4 f6 9. exf6 Nxf6 10. O-O Bd6 11. Nf3 Qc7 12. Bg5 O-O 13. Bh4 Nh5 0-1`,
  },
  {
    id: 'sample-exchange-blunder',
    title: 'Exchange French: Punishing a Hanging Pawn & Fork',
    subtitle: 'Shows a concrete tactical blunder & best-move alternatives',
    eco: 'C01',
    pgn: `[Event "Online Blitz 5+0"]
[White "Blitz Opponent"]
[Black "Active French"]
[Result "0-1"]
[ECO "C01"]

1. e4 e6 2. d4 d5 3. exd5 exd5 4. Nf3 Nc6 5. Bb5 Bd6 6. O-O Nge7 7. Re1 Bg4 8. c3 O-O 9. Bg5 f6 10. Bh4 Nf5 11. Bg3 Nxg3 12. hxg3 Ne7 13. Nbd2 c6 14. Bd3 Qc7 0-1`,
  },
];
