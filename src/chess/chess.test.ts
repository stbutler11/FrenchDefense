import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FRENCH_LINES,
  getMainLineNodes,
  lookupBookMove,
} from './repertoire';
import { findTopMoves, formatEval } from './engine';
import {
  analyzeGamePgn,
  SAMPLE_PGN_GAMES,
} from './analyzer';
import {
  advanceOpponentTurn,
  createTrainerSession,
  getCurrentBranches,
  requestTrainerHint,
  rewindTrainerToStep,
  selectTrainerBranch,
  submitUserTrainerMove,
} from './trainer';
import { Chess } from 'chess.js';

test('repertoire lines are all valid legal French Defence trees', () => {
  assert.ok(FRENCH_LINES.length >= 8);
  for (const line of FRENCH_LINES) {
    const mainNodes = getMainLineNodes(line);
    assert.ok(mainNodes.length >= 10, `${line.id} should have at least 10 plies`);
    assert.equal(mainNodes[0].san, 'e4');
    assert.equal(mainNodes[1].san, 'e6');
  }

  const chess = new Chess();
  chess.move('e4');
  chess.move('e6');
  chess.move('d4');
  chess.move('d5');
  chess.move('Nc3');
  const winawerBook = lookupBookMove(chess.fen(), 'Bb4');
  assert.equal(winawerBook.isBook, true);
});

test('engine detects mate in 1 and hanging material captures', () => {
  // Mate in 1: White Queen on h5, Bishop on c4, Black king on e8, pawn on f7
  const mateFen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
  const res = findTopMoves(mateFen, 3, 2);
  assert.equal(res.options[0].san, 'Qxf7#');
  assert.ok(res.options[0].evalCp > 25000);
  assert.equal(formatEval(res.options[0].evalCp), 'M1');

  // Undefended queen on d4, White queen on d1 has an open d-file to capture it
  const captureFen = 'rnb1kbnr/pppppppp/8/8/3q4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 1';
  const capRes = findTopMoves(captureFen, 3, 2);
  assert.equal(
    capRes.options[0].san,
    'Qxd4',
    `Expected capturing the hanging queen with Qxd4, got ${capRes.options[0].san}`
  );
  assert.ok(capRes.options[0].evalCp > 700);
});

test('PGN analyzer parses all sample games and generates candidate options', () => {
  for (const sample of SAMPLE_PGN_GAMES) {
    const analyzed = analyzeGamePgn(sample.pgn, 2);
    assert.equal(analyzed.frenchStats.isFrenchDefence, true);
    assert.ok(analyzed.plies.length >= 20, `${sample.id} should have >= 20 plies`);
    assert.ok(analyzed.whiteAccuracy >= 0 && analyzed.whiteAccuracy <= 100);
    assert.ok(analyzed.blackAccuracy >= 0 && analyzed.blackAccuracy <= 100);

    for (const ply of analyzed.plies) {
      assert.ok(ply.options.length >= 1, `Ply ${ply.ply} must include candidate options`);
      assert.ok(ply.explanation.length > 10, `Ply ${ply.ply} must include explanation`);
    }
  }
});

test('PGN analyzer detects French ...c5 and ...f6 breaks and rejects invalid input', () => {
  const closedTarrasch = SAMPLE_PGN_GAMES.find((g) => g.id === 'sample-tarrasch-f6')!;
  const analyzed = analyzeGamePgn(closedTarrasch.pgn, 2);
  assert.equal(analyzed.frenchStats.c5BreakMove, 5);
  assert.equal(analyzed.frenchStats.f6BreakMove, 8);

  assert.throws(() => analyzeGamePgn('   '), /Please paste a valid PGN/);
  assert.throws(() => analyzeGamePgn('1. e4 e99'), /Could not parse PGN/);
});

test('opening trainer enforces user moves, hints, and completes a line', () => {
  let state = createTrainerSession('rubinstein', false, 0);
  // White opens 1. e4
  state = advanceOpponentTurn(state);
  assert.equal(state.feedback, 'waiting_for_user');
  const fenAfterE4 = state.fen;

  // Wrong Black move: 1...c5 (Sicilian instead of French)
  state = submitUserTrainerMove(state, 'c7', 'c5');
  assert.equal(state.feedback, 'incorrect');
  assert.equal(state.fen, fenAfterE4);
  assert.equal(state.mistakesInSession, 1);

  // Request hint
  state = requestTrainerHint(state);
  assert.equal(state.feedback, 'hint_shown');
  assert.equal(state.hintLevel, 1);

  // Play correct French move 1...e6
  state = submitUserTrainerMove(state, 'e7', 'e6');
  assert.equal(state.feedback, 'correct');

  // Step through remaining moves of Rubinstein automatically
  let safety = 0;
  while (state.feedback !== 'completed' && safety < 30) {
    safety++;
    const nextNode = state.paths[state.pathIndex].nodes[state.stepIndex];
    if (nextNode.turn === 'w') {
      state = advanceOpponentTurn(state);
    } else {
      state = submitUserTrainerMove(state, nextNode.from, nextNode.to);
    }
  }
  assert.equal(state.feedback, 'completed');
});

test('trainer detects branch points with reasons and supports cross-line branching and rewind', () => {
  // Start in Winawer Main Line
  let state = createTrainerSession('winawer-main', true, 0, true);
  state = advanceOpponentTurn(state); // 1. e4
  state = submitUserTrainerMove(state, 'e7', 'e6'); // 1...e6
  state = advanceOpponentTurn(state); // 2. d4
  state = submitUserTrainerMove(state, 'd7', 'd5'); // 2...d5

  // At 2...d5, White has 4 major branches (Nc3, Nd2, e5, exd5)
  const whiteBranches = getCurrentBranches(state);
  assert.ok(whiteBranches.length >= 4, `Expected >= 4 White branches after 2...d5, got ${whiteBranches.length}`);
  for (const b of whiteBranches) {
    assert.ok(b.reason.length > 15, `Branch ${b.san} should have a meaningful reason`);
  }

  state = advanceOpponentTurn(state); // 3. Nc3

  // At 3. Nc3, Black has 3 major branches: Bb4 (Winawer), Nf6 (Classical), dxe4 (Rubinstein)
  const blackBranches = getCurrentBranches(state);
  const sans = blackBranches.map((b) => b.san);
  assert.ok(sans.includes('Bb4'));
  assert.ok(sans.includes('Nf6'));
  assert.ok(sans.includes('dxe4'));

  // Play 3...Nf6 on the board instead of 3...Bb4 -> should branch into Classical!
  state = submitUserTrainerMove(state, 'g8', 'f6');
  assert.equal(state.feedback, 'branched');
  assert.equal(state.activeLineId, 'classical-steinitz');

  // Rewind back to ply index 4 (after 2...d5, before 3. Nc3) and switch White to 3. e5 Advance
  state = rewindTrainerToStep(state, 4);
  assert.equal(state.history.length, 4);
  state = selectTrainerBranch(state, 'e5');
  assert.equal(state.activeLineId, 'advance-paulsen');
  assert.equal(state.history[4].san, 'e5');
});
