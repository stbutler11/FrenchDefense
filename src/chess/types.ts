export type PieceColor = 'w' | 'b';

export type ArrowColor = 'green' | 'amber' | 'blue' | 'red';

export interface BoardArrow {
  from: string;
  to: string;
  color: ArrowColor;
  label?: string;
}

export interface SquareHighlight {
  square: string;
  color: ArrowColor;
}

export type VariationCategory =
  | 'Winawer'
  | 'Classical'
  | 'Advance'
  | 'Tarrasch'
  | 'Rubinstein'
  | 'Exchange'
  | 'Sidelines';

export type LineDifficulty = 'Essential' | 'Intermediate' | 'Deep Theory';

export interface MoveNodeInput {
  san: string;
  comment: string;
  planTitle?: string;
  branchReason?: string;
  evalCp?: number;
  arrows?: BoardArrow[];
  highlights?: SquareHighlight[];
  sidelines?: MoveNodeInput[];
  next?: MoveNodeInput;
}

export interface MoveNode {
  id: string;
  ply: number;
  moveNumber: number;
  turn: PieceColor;
  san: string;
  from: string;
  to: string;
  fen: string;
  comment: string;
  planTitle?: string;
  branchReason?: string;
  evalCp: number;
  arrows: BoardArrow[];
  highlights: SquareHighlight[];
  isSideline: boolean;
  parentId: string | null;
  children: MoveNode[];
}

export interface FrenchLine {
  id: string;
  name: string;
  eco: string;
  variation: VariationCategory;
  difficulty: LineDifficulty;
  summary: string;
  keyThemes: string[];
  startingFen: string;
  rootMoves: MoveNode[];
  nodeMap: Record<string, MoveNode>;
}

export interface BookPositionEntry {
  eco: string;
  name: string;
  expectedMoves: Array<{
    san: string;
    comment: string;
    isMain: boolean;
  }>;
}

export type MoveClassification =
  | 'Book'
  | 'Best'
  | 'Excellent'
  | 'Good'
  | 'Inaccuracy'
  | 'Mistake'
  | 'Blunder';

export interface CandidateMoveOption {
  san: string;
  from: string;
  to: string;
  uci: string;
  evalCp: number;
  mateIn?: number;
  pv: string[];
  reason: string;
  tags: string[];
}

export interface AnalyzedPly {
  ply: number;
  moveNumber: number;
  turn: PieceColor;
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: number;
  evalAfter: number;
  cpLoss: number;
  classification: MoveClassification;
  isBook: boolean;
  bookName?: string;
  options: CandidateMoveOption[];
  explanation: string;
  arrows: BoardArrow[];
}

export interface FrenchGameStats {
  variationDetected: string;
  isFrenchDefence: boolean;
  c5BreakMove: number | null;
  f6BreakMove: number | null;
  lightBishopActivated: boolean;
  whiteSummary: Record<MoveClassification, number>;
  blackSummary: Record<MoveClassification, number>;
}

export interface AnalyzedGame {
  id: string;
  white: string;
  black: string;
  event: string;
  date: string;
  result: string;
  eco: string;
  openingName: string;
  plies: AnalyzedPly[];
  whiteAccuracy: number;
  blackAccuracy: number;
  frenchStats: FrenchGameStats;
}

export interface SamplePgnGame {
  id: string;
  title: string;
  subtitle: string;
  eco: string;
  pgn: string;
}

export interface KeyIdeaLesson {
  id: string;
  title: string;
  category: string;
  summary: string;
  fen: string;
  arrows: BoardArrow[];
  highlights: SquareHighlight[];
  moveSequence: Array<{
    san: string;
    note: string;
  }>;
}
