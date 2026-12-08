import { Chess } from 'chess.js';
import type {
  BookPositionEntry,
  FrenchLine,
  KeyIdeaLesson,
  LineDifficulty,
  MoveNode,
  MoveNodeInput,
  VariationCategory,
} from './types';

interface LineDefinition {
  id: string;
  name: string;
  eco: string;
  variation: VariationCategory;
  difficulty: LineDifficulty;
  summary: string;
  keyThemes: string[];
  tree: MoveNodeInput;
}

function buildChain(steps: Array<Omit<MoveNodeInput, 'next'>>): MoveNodeInput {
  if (steps.length === 0) {
    throw new Error('Line must contain at least one move');
  }
  let head: MoveNodeInput | undefined;
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    head = {
      ...step,
      next: head,
    };
  }
  return head!;
}

const LINE_DEFINITIONS: LineDefinition[] = [
  {
    id: 'winawer-main',
    name: 'Winawer Variation: Poisoned Pawn & 7...O-O',
    eco: 'C18',
    variation: 'Winawer',
    difficulty: 'Deep Theory',
    summary:
      'Black pins the c3 knight with 3...Bb4 and immediately strikes the center with ...c5, accepting doubled c-pawns in exchange for dark-square dominance and rapid queenside counterplay.',
    keyThemes: [
      'Pin c3 and trade off the dark-squared bishop on c3',
      'Target White’s weakened c4/a4 squares and overextended g4/e5 pawns',
      'Choose between sharp 7...Qc7 (Poisoned Pawn) or solid 7...O-O',
    ],
    tree: buildChain([
      {
        san: 'e4',
        planTitle: 'White Claims the Center',
        comment:
          'White opens with the King’s Pawn, staking immediate claim to e4 and d5 while opening lines for the queen and f1 bishop.',
        evalCp: 20,
        arrows: [{ from: 'e4', to: 'd5', color: 'blue' }],
      },
      {
        san: 'e6',
        planTitle: 'The French Invitation',
        comment:
          'Black prepares 2...d5 with a rock-solid pawn support on e6, temporarily locking in the c8 bishop in exchange for a resilient central chain.',
        evalCp: 25,
        arrows: [
          { from: 'e6', to: 'd5', color: 'green' },
          { from: 'd7', to: 'd5', color: 'green' },
        ],
      },
      {
        san: 'd4',
        comment:
          'White occupies the full center with d4 and e4, challenging Black to contest space immediately.',
        evalCp: 25,
      },
      {
        san: 'd5',
        planTitle: 'Striking at e4',
        comment:
          'Black stakes an equal share of the center and attacks e4, forcing White to decide how to resolve the central tension.',
        evalCp: 25,
        arrows: [{ from: 'd5', to: 'e4', color: 'green' }],
      },
      {
        san: 'Nc3',
        comment:
          'The sharpest main-line response: White defends e4 with a developing knight move and prepares to push e5 or Bg5.',
        evalCp: 30,
      },
      {
        san: 'Bb4',
        planTitle: 'The Winawer Pin',
        comment:
          'Nimzowitsch’s signature move. Black pins the c3 defender so e4 is indirectly under pressure again, ready to damage White’s queenside pawns.',
        evalCp: 30,
        arrows: [{ from: 'b4', to: 'e1', color: 'green' }],
      },
      {
        san: 'e5',
        comment:
          'White gains kingside space and fixes the pawn chain, removing the pin pressure from e4.',
        evalCp: 35,
        sidelines: [
          buildChain([
            {
              san: 'exd5',
              planTitle: 'Exchange Sideline after 3...Bb4',
              comment:
                'White releases tension early. Because the b4 bishop can drop back or stay active, Black easily equalizes with 4...exd5 and ...Nc6/...Nge7.',
              evalCp: 0,
            },
            {
              san: 'exd5',
              comment:
                'Recapturing toward the center opens the e-file and frees the c8 bishop—Black’s main French problem is solved on move 4.',
              evalCp: 0,
              arrows: [{ from: 'c8', to: 'f5', color: 'green' }],
            },
            {
              san: 'Bd3',
              comment: 'White develops naturally toward the kingside.',
              evalCp: 5,
            },
            {
              san: 'Nc6',
              comment:
                'Pressure on d4 begins immediately; Black will follow with ...Nge7 and ...Bf5 to challenge White’s best bishop.',
              evalCp: 0,
              arrows: [{ from: 'c6', to: 'd4', color: 'green' }],
            },
          ]),
        ],
      },
      {
        san: 'c5',
        planTitle: 'Attacking the Base (d4)',
        comment:
          'Mandatory French Defence counterstrike. When White plays e5, d4 becomes the base of the pawn chain—Black must undermine it immediately.',
        evalCp: 30,
        arrows: [{ from: 'c5', to: 'd4', color: 'green' }],
      },
      {
        san: 'a3',
        comment:
          'White puts the question to the b4 bishop at once, forcing Black to concede the bishop pair in return for fractured queenside pawns.',
        evalCp: 35,
      },
      {
        san: 'Bxc3+',
        comment:
          'Black doubles White’s c-pawns. White gains the bishop pair and dark-square potential, while Black targets c4 and the weak c3/a3 complex.',
        evalCp: 35,
        sidelines: [
          buildChain([
            {
              san: 'Ba5',
              planTitle: 'Armenian Variation (5...Ba5)',
              comment:
                'Keeping the bishop pair alive! White often responds 6. b4 cxb4 7. Nb5 to exploit dark squares, leading to wild tactical play.',
              evalCp: 45,
            },
            {
              san: 'b4',
              comment: 'White drives the bishop back and attacks c5.',
              evalCp: 50,
            },
            {
              san: 'cxd4',
              comment: 'Black opens the c-file and counterattacks c3.',
              evalCp: 45,
            },
          ]),
        ],
      },
      {
        san: 'bxc3',
        comment:
          'White’s structure is split, creating a target on c4/c3, though the a3-f8 diagonal is now open for Ba3.',
        evalCp: 35,
      },
      {
        san: 'Ne7',
        planTitle: 'Flexible Knight Development',
        comment:
          'Played over 6...Nc6 so the knight can reroute to f5 or g6, while keeping c7/a5 open for the queen and avoiding blocking the c-file.',
        evalCp: 35,
        arrows: [
          { from: 'e7', to: 'f5', color: 'blue' },
          { from: 'e7', to: 'g6', color: 'blue' },
        ],
      },
      {
        san: 'Qg4',
        planTitle: 'The Main Winawer Clash',
        comment:
          'White targets the weakened g7 square, forcing Black to choose between sacrificing the kingside pawns (7...Qc7) or castling straight into the attack (7...O-O).',
        evalCp: 40,
        arrows: [{ from: 'g4', to: 'g7', color: 'red' }],
      },
      {
        san: 'O-O',
        planTitle: 'Solid Castling (7...O-O)',
        comment:
          'Recommended for practical mastery: Black ignores the g7 scare (since 8. Qxg7?? Rg8 traps/loses initiative or 8. Bh6 Ng6 defends) and prepares ...Nbc6, ...Qa5, and ...f6!',
        evalCp: 35,
        arrows: [
          { from: 'b8', to: 'c6', color: 'green' },
          { from: 'd8', to: 'a5', color: 'blue' },
        ],
        sidelines: [
          buildChain([
            {
              san: 'Qc7',
              planTitle: 'Winawer Poisoned Pawn (7...Qc7)',
              comment:
                'The sharpest theoretical battleground in chess: Black sacrifices g7 and h8 to grab c3/c2 and counterattack White’s uncastled king.',
              evalCp: 40,
            },
            {
              san: 'Qxg7',
              comment: 'White accepts the challenge and attacks the h8 rook.',
              evalCp: 40,
            },
            {
              san: 'Rg8',
              comment: 'Black activates the rook with tempo.',
              evalCp: 40,
            },
            {
              san: 'Qxh7',
              comment: 'White snatches a second pawn, creating a passed h-pawn.',
              evalCp: 45,
            },
            {
              san: 'cxd4',
              comment:
                'Black rips open the center and threatens ...Qxc3+ followed by ...Qxa1.',
              evalCp: 40,
              arrows: [{ from: 'c7', to: 'c3', color: 'green' }],
            },
          ]),
        ],
      },
      {
        san: 'Bd3',
        comment:
          'White eyes h7 and prepares Nf3/Qh5 attacking motifs. Black must strike quickly on the queenside.',
        evalCp: 40,
      },
      {
        san: 'Nbc6',
        comment:
          'Increasing pressure on d4 and preparing ...c4 or ...Qa5/...f5 depending on White’s next move.',
        evalCp: 30,
        arrows: [{ from: 'c6', to: 'd4', color: 'green' }],
      },
    ]),
  },
  {
    id: 'classical-steinitz',
    name: 'Classical Variation: Steinitz & 4. Bg5',
    eco: 'C11',
    variation: 'Classical',
    difficulty: 'Essential',
    summary:
      'Black develops 3...Nf6 to pressure e4 immediately. Against 4. e5 (Steinitz), Black retreats ...Nfd7 and attacks the chain with ...c5 and ...f6; against 4. Bg5, Black unpins with ...Be7.',
    keyThemes: [
      'Use ...Nf6 to force White to commit e4 early',
      'In the Steinitz (4. e5 Nfd7), strike both d4 (...c5) and e5 (...f6)',
      'Against 4. Bg5 Be7 5. e5 Nfd7, trade dark-squared bishops cleanly',
    ],
    tree: buildChain([
      {
        san: 'e4',
        comment: 'White opens the king pawn.',
        evalCp: 20,
      },
      {
        san: 'e6',
        comment: 'Black initiates the French Defence.',
        evalCp: 25,
      },
      {
        san: 'd4',
        comment: 'White builds the classic two-pawn center.',
        evalCp: 25,
      },
      {
        san: 'd5',
        comment: 'Black challenges e4 directly.',
        evalCp: 25,
      },
      {
        san: 'Nc3',
        comment: 'White defends e4 with the queen knight.',
        evalCp: 30,
      },
      {
        san: 'Nf6',
        planTitle: 'The Classical 3...Nf6',
        comment:
          'Solid and classical: Black develops a kingside piece toward the center and puts direct pressure on e4.',
        evalCp: 30,
        arrows: [{ from: 'f6', to: 'e4', color: 'green' }],
      },
      {
        san: 'e5',
        planTitle: 'The Steinitz Advance',
        comment:
          'White pushes forward to gain space and kick the f6 knight. Black’s knight drops to d7, eyeing the c5 break and f6 counter-break.',
        evalCp: 35,
        sidelines: [
          buildChain([
            {
              san: 'Bg5',
              planTitle: 'Classical Main Line (4. Bg5)',
              comment:
                'White pins the f6 knight so e4 remains indirectly defended. Black unpins with 4...Be7 (Classical) or captures 4...dxe4 (Burn).',
              evalCp: 30,
            },
            {
              san: 'Be7',
              comment: 'Calmly breaks the pin and prepares castling.',
              evalCp: 30,
            },
            {
              san: 'e5',
              comment: 'White advances and drives the knight to d7.',
              evalCp: 35,
            },
            {
              san: 'Nfd7',
              comment:
                'The key Classical maneuver: Black prepares ...c5 and ...Bxg5 to trade off White’s active bishop.',
              evalCp: 30,
              arrows: [
                { from: 'c7', to: 'c5', color: 'green' },
                { from: 'e7', to: 'g5', color: 'blue' },
              ],
            },
            {
              san: 'Bxe7',
              comment: 'White trades bishops before Black can play ...Bxg5 on better terms.',
              evalCp: 30,
            },
            {
              san: 'Qxe7',
              comment:
                'Black’s queen steps up comfortably; next come ...a6, ...c5, and ...Nc6 with healthy counterplay.',
              evalCp: 25,
            },
          ]),
        ],
      },
      {
        san: 'Nfd7',
        comment:
          'The natural Steinitz retreat. From d7, the knight supports both ...c5 and ...f6.',
        evalCp: 35,
        arrows: [
          { from: 'c7', to: 'c5', color: 'green' },
          { from: 'f7', to: 'f6', color: 'blue' },
        ],
      },
      {
        san: 'f4',
        comment:
          'White reinforces e5 and builds a huge spatial clamp, intending Nf3, Be3, Qd2, and a kingside attack.',
        evalCp: 40,
      },
      {
        san: 'c5',
        planTitle: 'Undermining d4',
        comment:
          'Black immediately attacks White’s d4 base before White can consolidate with Nf3 and Be3.',
        evalCp: 35,
        arrows: [{ from: 'c5', to: 'd4', color: 'green' }],
      },
      {
        san: 'Nf3',
        comment: 'White develops and bolsters d4.',
        evalCp: 35,
      },
      {
        san: 'Nc6',
        comment:
          'Adding a second attacker to d4. Black prepares ...Qb6 or ...cxd4 followed by ...Bc5/...Qb6.',
        evalCp: 35,
        arrows: [{ from: 'c6', to: 'd4', color: 'green' }],
      },
      {
        san: 'Be3',
        comment: 'White overprotects d4 and clears the back rank.',
        evalCp: 35,
      },
      {
        san: 'cxd4',
        planTitle: 'Opening the c-File & Attacking b2',
        comment:
          'Black clarifies the center now that White’s dark-squared bishop is committed to e3, preparing ...Bc5 or ...Qb6.',
        evalCp: 30,
        sidelines: [
          buildChain([
            {
              san: 'a6',
              comment:
                'A flexible waiting move stopping Nb5 and preparing ...b5 or ...Qb6.',
              evalCp: 35,
            },
          ]),
        ],
      },
      {
        san: 'Nxd4',
        comment: 'White recaptures with the knight to keep the center firm.',
        evalCp: 30,
      },
      {
        san: 'Qb6',
        planTitle: 'Dual Threat on d4 and b2',
        comment:
          'Black hits b2 and adds pressure to d4, forcing White into precise defense (Qd2 or a3).',
        evalCp: 25,
        arrows: [
          { from: 'b6', to: 'b2', color: 'green' },
          { from: 'b6', to: 'd4', color: 'blue' },
        ],
      },
    ]),
  },
  {
    id: 'advance-paulsen',
    name: 'Advance Variation: Paulsen Attack (5...Qb6)',
    eco: 'C02',
    variation: 'Advance',
    difficulty: 'Essential',
    summary:
      'Against 3. e5, Black wastes no time attacking the d4 pawn chain base with ...c5, ...Nc6, and ...Qb6, then reroutes the g8 knight to f5 via h6 and activates the c8 bishop on b5.',
    keyThemes: [
      'Pile maximum pressure onto d4: ...c5, ...Nc6, ...Qb6, ...Nh6-f5',
      'Trade off the “bad” c8 bishop via ...Bd7-b5 when White plays Be2',
      'Maintain tension on d4 until White commits or capture at the right moment',
    ],
    tree: buildChain([
      {
        san: 'e4',
        comment: 'White claims central space.',
        evalCp: 20,
      },
      {
        san: 'e6',
        comment: 'The French Defence.',
        evalCp: 25,
      },
      {
        san: 'd4',
        comment: 'White builds the center.',
        evalCp: 25,
      },
      {
        san: 'd5',
        comment: 'Black attacks e4.',
        evalCp: 25,
      },
      {
        san: 'e5',
        planTitle: 'The Advance Variation',
        comment:
          'White grabs space on move 3 immediately, keeping c3 free for a pawn (c3) to bolster d4. Black’s plan is crystal clear: attack d4 relentlessly.',
        evalCp: 20,
        arrows: [{ from: 'e5', to: 'f6', color: 'red' }],
      },
      {
        san: 'c5',
        planTitle: 'Immediate Counterattack on d4',
        comment:
          'Every Advance French player’s automatic response. Because White spent a tempo on e5 instead of developing, Black immediately hits the chain base.',
        evalCp: 15,
        arrows: [{ from: 'c5', to: 'd4', color: 'green' }],
      },
      {
        san: 'c3',
        comment:
          'White reinforces d4 with a pawn so that after ...cxd4 cxd4, White still has a strong pawn on d4.',
        evalCp: 20,
      },
      {
        san: 'Nc6',
        comment: 'Adding a second attacker to d4.',
        evalCp: 15,
        arrows: [{ from: 'c6', to: 'd4', color: 'green' }],
      },
      {
        san: 'Nf3',
        comment: 'White develops and adds a second defender to d4.',
        evalCp: 20,
      },
      {
        san: 'Qb6',
        planTitle: 'The Paulsen Pressure',
        comment:
          'A hallmark French move: the queen attacks d4 a third time and eyes b2, preventing White from easily developing the c1 bishop without dropping b2.',
        evalCp: 15,
        arrows: [
          { from: 'b6', to: 'd4', color: 'green' },
          { from: 'b6', to: 'b2', color: 'blue' },
        ],
        sidelines: [
          buildChain([
            {
              san: 'Bd7',
              planTitle: 'Solid 5...Bd7 Setup',
              comment:
                'A flexible alternative preparing ...Rc8 or ...Qb6 while avoiding some sharp gambit lines.',
              evalCp: 25,
            },
          ]),
        ],
      },
      {
        san: 'a3',
        planTitle: 'White Prepares b4 Expansion',
        comment:
          'White aims to gain queenside space with b4 and defend b2 indirectly. Black responds either by locking the queenside with 6...c4 or developing with 6...Nh6.',
        evalCp: 20,
        sidelines: [
          buildChain([
            {
              san: 'Be2',
              planTitle: 'Main Line 6. Be2',
              comment:
                'White prepares O-O and ignores b2 (6...Qxb2?? is risky after 7. O-O? Actually 6...cxd4 7. cxd4 Nh6! is the classic plan).',
              evalCp: 20,
            },
            {
              san: 'cxd4',
              comment: 'Now Black resolves the center so the f5 square opens for the knight.',
              evalCp: 15,
            },
            {
              san: 'cxd4',
              comment: 'White recaptures, leaving d4 as an isolated target for Black’s pieces.',
              evalCp: 15,
            },
            {
              san: 'Nh6',
              planTitle: 'The ...Nh6-f5 Maneuver',
              comment:
                'Since e7 blocks the f8 bishop, the knight leaps to h6 heading for f5 to pile onto d4! (If Bxh6 gxh6, Black gets the bishop pair and half-open g-file.)',
              evalCp: 10,
              arrows: [{ from: 'h6', to: 'f5', color: 'green' }],
            },
          ]),
          buildChain([
            {
              san: 'Bd3',
              planTitle: 'Milner-Barry Gambit (6. Bd3)',
              comment:
                'White offers the d4 pawn for rapid kingside development. Black can accept safely: 6...cxd4 7. cxd4 Bd7 8. O-O Nxd4!',
              evalCp: 10,
            },
            {
              san: 'cxd4',
              comment: 'Black accepts the tension.',
              evalCp: 5,
            },
            {
              san: 'cxd4',
              comment: 'White keeps the gambit offer open.',
              evalCp: 5,
            },
            {
              san: 'Bd7',
              comment:
                'Essential trick! Guards against Bb5+ traps so Black can now win d4 cleanly on the next move.',
              evalCp: 0,
            },
            {
              san: 'O-O',
              comment: 'White castles, hoping for Re1 and Nc3 compensation.',
              evalCp: 0,
            },
            {
              san: 'Nxd4',
              comment:
                'Black wins the pawn! After 9. Nxd4 Qxd4, White cannot easily trap the queen and Black is a healthy pawn up.',
              evalCp: -40,
            },
          ]),
        ],
      },
      {
        san: 'c4',
        planTitle: 'Clamping the Queenside (6...c4)',
        comment:
          'Black locks down White’s b4 idea forever, secures the a5-b3 outposts, and prepares ...Na5, ...Bd7, and ...O-O-O or ...f6.',
        evalCp: 15,
        arrows: [{ from: 'c4', to: 'b3', color: 'blue' }],
        sidelines: [
          buildChain([
            {
              san: 'Nh6',
              planTitle: 'Keeping Tension (6...Nh6)',
              comment:
                'Black develops the knight toward f5 while keeping the option of ...cxd4 or ...c4.',
              evalCp: 20,
            },
          ]),
        ],
      },
      {
        san: 'Nbd2',
        comment: 'White prepares b3 to challenge the c4 clamp and untangle the queenside.',
        evalCp: 20,
      },
      {
        san: 'Na5',
        comment:
          'Black reinforces c4 and eyes the weak b3 square before White can break comfortably.',
        evalCp: 15,
        arrows: [{ from: 'a5', to: 'b3', color: 'green' }],
      },
    ]),
  },
  {
    id: 'tarrasch-open',
    name: 'Tarrasch Open (3...c5): Dynamic IQP Play',
    eco: 'C07',
    variation: 'Tarrasch',
    difficulty: 'Essential',
    summary:
      'Against 3. Nd2, Black avoids blocking the c-pawn and immediately counters with 3...c5! Black accepts an isolated queen’s pawn (IQP) in return for completely free piece development.',
    keyThemes: [
      'Solve the c8 bishop instantly by opening the center with 3...c5',
      'Use open files and active bishops (...Bd6, ...Bg4) to offset the d5 IQP',
      'Know when to advance ...d4 to trade off the weakness or launch an attack',
    ],
    tree: buildChain([
      {
        san: 'e4',
        comment: 'White opens e4.',
        evalCp: 20,
      },
      {
        san: 'e6',
        comment: 'Black plays the French.',
        evalCp: 25,
      },
      {
        san: 'd4',
        comment: 'White claims the center.',
        evalCp: 25,
      },
      {
        san: 'd5',
        comment: 'Black challenges e4.',
        evalCp: 25,
      },
      {
        san: 'Nd2',
        planTitle: 'The Tarrasch Variation',
        comment:
          'White defends e4 without blocking the c-pawn (so c3 remains possible) and avoids the Winawer pin (3...Bb4 is met by c3).',
        evalCp: 25,
      },
      {
        san: 'c5',
        planTitle: 'The Open Tarrasch (3...c5)',
        comment:
          'Black strikes the center immediately! Since White’s knight is on d2 rather than c3, d4 has less pressure-resistance.',
        evalCp: 20,
        arrows: [{ from: 'c5', to: 'd4', color: 'green' }],
      },
      {
        san: 'exd5',
        comment: 'White opens the center, aiming to isolate Black’s d5 pawn.',
        evalCp: 20,
        sidelines: [
          buildChain([
            {
              san: 'Ngf3',
              comment:
                'If White avoids exd5, Black simply develops with 4...Nc6 or 4...cxd4 5. Nxd4 Nf6 with effortless equality.',
              evalCp: 10,
            },
          ]),
        ],
      },
      {
        san: 'exd5',
        planTitle: 'Accepting the Isolated Queen’s Pawn',
        comment:
          'Black recaptures toward the center (4...Qxd5 is also playable) to free the c8 bishop and gain easy piece activity.',
        evalCp: 20,
        arrows: [{ from: 'c8', to: 'g4', color: 'green' }],
      },
      {
        san: 'Ngf3',
        comment: 'White develops and eyes the d4 blockade square.',
        evalCp: 25,
      },
      {
        san: 'Nc6',
        comment:
          'Rapid development, putting immediate eyes on d4 so White cannot lazily anchor a piece there.',
        evalCp: 20,
      },
      {
        san: 'Bb5',
        comment: 'White pins the c6 knight and prepares O-O.',
        evalCp: 25,
      },
      {
        san: 'Bd6',
        planTitle: 'Active Diagonal for the Bishop',
        comment:
          'Targeting the kingside while preparing ...Nge7 or ...Nf6 and castling. Black has zero cramp!',
        evalCp: 20,
        arrows: [{ from: 'd6', to: 'h2', color: 'blue' }],
      },
      {
        san: 'dxc5',
        comment: 'White fixes the isolated d5 pawn and opens the d4 square.',
        evalCp: 25,
      },
      {
        san: 'Bxc5',
        comment:
          'Black recaptures cleanly; next come ...Nge7, ...O-O, ...Bg4 (pinning f3) and ...Re8.',
        evalCp: 20,
      },
      {
        san: 'O-O',
        comment: 'White castles into safety.',
        evalCp: 25,
      },
      {
        san: 'Nge7',
        comment:
          'Placing the knight on e7 keeps the d6/c5 bishop diagonals clear and avoids pinning headaches after Bg5.',
        evalCp: 20,
      },
    ]),
  },
  {
    id: 'tarrasch-closed',
    name: 'Tarrasch Closed (3...Nf6): The ...f6 Counter-Break',
    eco: 'C05',
    variation: 'Tarrasch',
    difficulty: 'Intermediate',
    summary:
      'For players who prefer closed strategic battles without an IQP: 3...Nf6 invites 4. e5 Nfd7, then Black tears open White’s center with both ...c5 and ...f6.',
    keyThemes: [
      'Avoid the IQP by meeting 3. Nd2 with 3...Nf6',
      'Retreat ...Nfd7 and strike d4 with ...c5',
      'Time the ...f6 break after White’s f4/Ne2 to open the f-file for Black’s rook',
    ],
    tree: buildChain([
      {
        san: 'e4',
        comment: 'White starts with 1. e4.',
        evalCp: 20,
      },
      {
        san: 'e6',
        comment: 'French Defence.',
        evalCp: 25,
      },
      {
        san: 'd4',
        comment: 'White takes the center.',
        evalCp: 25,
      },
      {
        san: 'd5',
        comment: 'Black counters d5.',
        evalCp: 25,
      },
      {
        san: 'Nd2',
        comment: 'The Tarrasch move.',
        evalCp: 25,
      },
      {
        san: 'Nf6',
        planTitle: 'Closed Tarrasch (3...Nf6)',
        comment:
          'Black invites 4. e5 to enter a structured pawn-chain battle without giving up an isolated d-pawn.',
        evalCp: 30,
      },
      {
        san: 'e5',
        comment: 'White gains space and attacks the f6 knight.',
        evalCp: 30,
      },
      {
        san: 'Nfd7',
        comment: 'Retreats to prepare ...c5 and ...f6.',
        evalCp: 30,
      },
      {
        san: 'Bd3',
        comment: 'White aims the bishop at h7 and prepares Ne2 and c3.',
        evalCp: 30,
      },
      {
        san: 'c5',
        comment: 'The mandatory strike against White’s d4 base.',
        evalCp: 30,
        arrows: [{ from: 'c5', to: 'd4', color: 'green' }],
      },
      {
        san: 'c3',
        comment: 'White reinforces d4.',
        evalCp: 30,
      },
      {
        san: 'Nc6',
        comment: 'Pressures d4 and prepares ...cxd4 followed by ...f6.',
        evalCp: 25,
      },
      {
        san: 'Ne2',
        comment:
          'White keeps the f-pawn free (f4) and defends d4 with the knight instead of blocking f3.',
        evalCp: 30,
      },
      {
        san: 'cxd4',
        comment: 'Black trades to fix White’s d4 pawn before launching ...f6.',
        evalCp: 25,
      },
      {
        san: 'cxd4',
        comment: 'White maintains the d4-e5 chain.',
        evalCp: 25,
      },
      {
        san: 'f6',
        planTitle: 'The Classic ...f6 Break',
        comment:
          'With White’s e5 pawn lacking a knight on f3, Black immediately attacks the tip of the chain! After 9. exf6 Nxf6, Black enjoys active knights and an open f-file.',
        evalCp: 15,
        arrows: [{ from: 'f6', to: 'e5', color: 'green' }],
      },
    ]),
  },
  {
    id: 'rubinstein',
    name: 'Rubinstein Variation (3...dxe4): Solid & Reliable',
    eco: 'C10',
    variation: 'Rubinstein',
    difficulty: 'Essential',
    summary:
      'A practical, low-theory weapon against both 3. Nc3 and 3. Nd2: Black captures 3...dxe4 immediately, neutralizing White’s attacking chances and preparing ...Nd7, ...Ngf6, and ...c5.',
    keyThemes: [
      'Works cleanly against both 3. Nc3 and 3. Nd2',
      'Develop ...Nd7 first so ...Ngf6 recaptures smoothly without doubling pawns',
      'Break in the center with ...c5 and fianchetto ...b6/...Bb7 to unleash the light-squared bishop',
    ],
    tree: buildChain([
      {
        san: 'e4',
        comment: 'White opens e4.',
        evalCp: 20,
      },
      {
        san: 'e6',
        comment: 'French Defence.',
        evalCp: 25,
      },
      {
        san: 'd4',
        comment: 'White claims the center.',
        evalCp: 25,
      },
      {
        san: 'd5',
        comment: 'Black challenges e4.',
        evalCp: 25,
      },
      {
        san: 'Nc3',
        comment: 'White defends e4 (the exact same plan works against 3. Nd2).',
        evalCp: 30,
      },
      {
        san: 'dxe4',
        planTitle: 'The Rubinstein Capture',
        comment:
          'Black simplifies the center early, sidestepping all Winawer and Classical theory while maintaining a rock-solid position.',
        evalCp: 35,
      },
      {
        san: 'Nxe4',
        comment: 'White centralizes the knight with a slight space edge.',
        evalCp: 35,
      },
      {
        san: 'Nd7',
        planTitle: 'The Rubinstein Knight Order',
        comment:
          'Crucial move order! By putting the b8 knight on d7 first, Black ensures 5...Ngf6 can be recaptured by a knight after Nxf6+, preserving a pristine pawn structure.',
        evalCp: 35,
        arrows: [{ from: 'd7', to: 'f6', color: 'green' }],
      },
      {
        san: 'Nf3',
        comment: 'White develops naturally.',
        evalCp: 35,
      },
      {
        san: 'Ngf6',
        comment: 'Challenges White’s centralized e4 knight at once.',
        evalCp: 35,
        arrows: [{ from: 'f6', to: 'e4', color: 'green' }],
      },
      {
        san: 'Nxf6+',
        comment: 'White trades knights to avoid losing time retreating.',
        evalCp: 35,
      },
      {
        san: 'Nxf6',
        comment:
          'Black recaptures cleanly. Next plans: ...c5 to challenge d4, ...Be7, ...O-O, and ...b6 + ...Bb7 to give the French bishop a monster diagonal!',
        evalCp: 30,
        arrows: [
          { from: 'c7', to: 'c5', color: 'green' },
          { from: 'c8', to: 'b7', color: 'blue' },
        ],
      },
      {
        san: 'Bd3',
        comment: 'White points the bishop at the kingside.',
        evalCp: 35,
      },
      {
        san: 'c5',
        planTitle: 'Equalizing Strike (...c5)',
        comment:
          'Black hits d4 immediately so White cannot build an uncontested kingside clamp.',
        evalCp: 25,
        arrows: [{ from: 'c5', to: 'd4', color: 'green' }],
      },
    ]),
  },
  {
    id: 'exchange-active',
    name: 'Exchange Variation (3. exd5): Breaking Symmetry',
    eco: 'C01',
    variation: 'Exchange',
    difficulty: 'Essential',
    summary:
      'When White plays 3. exd5 exd5, symmetry can lull Black into passivity. Instead, develop actively with ...Bd6, ...Nc6, and ...Bg4 (or ...Nge7 + ...Bf5) to create imbalanced play.',
    keyThemes: [
      'Avoid passive mirroring; seek active piece diagonals immediately',
      'Trade off White’s strong d3 bishop with ...Bf5 or pin f3 with ...Bg4',
      'Consider opposite-side castling (...Nc6, ...Bg4, ...Qd7, ...O-O-O) to play for a win',
    ],
    tree: buildChain([
      {
        san: 'e4',
        comment: 'White opens e4.',
        evalCp: 20,
      },
      {
        san: 'e6',
        comment: 'French Defence.',
        evalCp: 25,
      },
      {
        san: 'd4',
        comment: 'White occupies d4.',
        evalCp: 25,
      },
      {
        san: 'd5',
        comment: 'Black challenges e4.',
        evalCp: 25,
      },
      {
        san: 'exd5',
        planTitle: 'The Exchange Variation',
        comment:
          'White releases all central tension. Black’s c8 bishop is no longer locked in, so Black already has full equality.',
        evalCp: 5,
      },
      {
        san: 'exd5',
        comment: 'Black opens the e-file and frees the c8-h3 diagonal.',
        evalCp: 5,
        arrows: [{ from: 'c8', to: 'g4', color: 'green' }],
      },
      {
        san: 'Nf3',
        comment: 'White develops the kingside knight.',
        evalCp: 10,
      },
      {
        san: 'Nc6',
        planTitle: 'Asymmetric Development',
        comment:
          'Developing ...Nc6 before ...Nf6 signals an ambitious plan: Black keeps the option of ...Bg4, ...Qd7, and ...O-O-O to break symmetry!',
        evalCp: 5,
        sidelines: [
          buildChain([
            {
              san: 'Bd6',
              comment: 'Solid classical placement eyeing h2 and preparing ...Ne7 and ...Bf5.',
              evalCp: 10,
            },
          ]),
        ],
      },
      {
        san: 'Bb5',
        comment: 'White pins c6 and prepares O-O.',
        evalCp: 10,
      },
      {
        san: 'Bd6',
        comment: 'Black develops the dark-squared bishop aggressively.',
        evalCp: 5,
      },
      {
        san: 'O-O',
        comment: 'White castles kingside.',
        evalCp: 10,
      },
      {
        san: 'Nge7',
        planTitle: 'Avoiding Pins & Preparing ...Bg4',
        comment:
          'Putting the knight on e7 supports c6 and avoids Bg5 pins, while leaving the f-pawn free if needed.',
        evalCp: 5,
      },
      {
        san: 'Re1',
        comment: 'White contests the open e-file.',
        evalCp: 10,
      },
      {
        san: 'Bg4',
        planTitle: 'Pinning the f3 Defender',
        comment:
          'Black pins the f3 knight and pressures d4 indirectly, creating real tactical targets if White gets careless.',
        evalCp: 0,
        arrows: [{ from: 'g4', to: 'd1', color: 'green' }],
      },
    ]),
  },
  {
    id: 'anti-french-kia',
    name: 'Anti-French Sidelines: King’s Indian Attack (2. d3)',
    eco: 'C00',
    variation: 'Sidelines',
    difficulty: 'Intermediate',
    summary:
      'When White avoids 2. d4 and plays 2. d3 (King’s Indian Attack) or 2. Nf3, Black should not overextend—build a rock-solid central structure with ...d5, ...c5, ...Nc6, and ...Nf6.',
    keyThemes: [
      'Take central space cleanly with ...d5 and ...c5',
      'Develop ...Nc6, ...Nf6, and ...Be7 without creating premature weaknesses',
      'Use ...b5 queenside expansion to outpace White’s slow kingside attack',
    ],
    tree: buildChain([
      {
        san: 'e4',
        comment: 'White opens e4.',
        evalCp: 20,
      },
      {
        san: 'e6',
        comment: 'French Defence.',
        evalCp: 25,
      },
      {
        san: 'd3',
        planTitle: 'King’s Indian Attack (2. d3)',
        comment:
          'White sidesteps main French theory, aiming for Nd2, Ngf3, g3, Bg2, O-O, and a later e5 kingside attack.',
        evalCp: 10,
      },
      {
        san: 'd5',
        comment: 'Black claims the center immediately.',
        evalCp: 5,
      },
      {
        san: 'Nd2',
        comment: 'White avoids pawn trades and develops flexibly.',
        evalCp: 10,
      },
      {
        san: 'Nf6',
        comment: 'Black develops toward the center and keeps e4 watched.',
        evalCp: 5,
      },
      {
        san: 'Ngf3',
        comment: 'White reinforces e5 and prepares g3.',
        evalCp: 10,
      },
      {
        san: 'c5',
        planTitle: 'Claiming Queenside Space',
        comment:
          'With White’s pawns passive on d3/e4, Black takes generous space on the queenside and center.',
        evalCp: 0,
        arrows: [{ from: 'c5', to: 'd4', color: 'green' }],
      },
      {
        san: 'g3',
        comment: 'White prepares to fianchetto the king’s bishop.',
        evalCp: 10,
      },
      {
        san: 'Nc6',
        comment: 'Strengthening control of d4 and e5.',
        evalCp: 0,
      },
      {
        san: 'Bg2',
        comment: 'White completes the fianchetto.',
        evalCp: 5,
      },
      {
        san: 'Be7',
        comment:
          'Calm, flexible development. Black will castle kingside and expand on the queenside with ...b5 and ...a5, or meet e5 with ...Nd7.',
        evalCp: 0,
      },
    ]),
  },
];

let nodeCounter = 0;

function instantiateMoveNode(
  input: MoveNodeInput,
  chess: Chess,
  parentId: string | null,
  isSideline: boolean,
  nodeMap: Record<string, MoveNode>
): MoveNode {
  const moveObj = chess.move(input.san);
  if (!moveObj) {
    throw new Error(`Invalid SAN "${input.san}" at FEN "${chess.fen()}"`);
  }

  const ply = chess.history().length;
  const moveNumber = Math.ceil(ply / 2);
  const id = `n-${++nodeCounter}`;

  const node: MoveNode = {
    id,
    ply,
    moveNumber,
    turn: moveObj.color,
    san: moveObj.san,
    from: moveObj.from,
    to: moveObj.to,
    fen: chess.fen(),
    comment: input.comment,
    planTitle: input.planTitle,
    evalCp: input.evalCp ?? 0,
    arrows: input.arrows ?? [],
    highlights: input.highlights ?? [],
    isSideline,
    parentId,
    children: [],
  };

  nodeMap[id] = node;

  // Main continuation
  if (input.next) {
    const childChess = new Chess(node.fen);
    // Preserve move count history by copying moves or tracking ply offset?
    // Wait: Chess(fen) keeps fullmove number in FEN, so history() length resets!
    // Let's fix ply calculation using the FEN move number + turn!
    const nextNode = instantiateMoveNodeWithPly(
      input.next,
      childChess,
      id,
      false,
      nodeMap,
      ply + 1
    );
    node.children.push(nextNode);
  }

  // Sidelines branching from this exact position (alternatives TO input.next? No! Sidelines stored on a node are alternatives TO THAT NODE itself from parent's FEN!)
  // Wait: let's handle sidelines cleanly in instantiateMoveNodeWithPly!
  return node;
}

function instantiateMoveNodeWithPly(
  input: MoveNodeInput,
  chessBeforeMove: Chess,
  parentId: string | null,
  isSideline: boolean,
  nodeMap: Record<string, MoveNode>,
  ply: number
): MoveNode {
  const fenBefore = chessBeforeMove.fen();
  const moveObj = chessBeforeMove.move(input.san);
  if (!moveObj) {
    throw new Error(`Invalid SAN "${input.san}" at FEN "${fenBefore}"`);
  }

  const moveNumber = Math.ceil(ply / 2);
  const id = `n-${++nodeCounter}`;

  const node: MoveNode = {
    id,
    ply,
    moveNumber,
    turn: moveObj.color,
    san: moveObj.san,
    from: moveObj.from,
    to: moveObj.to,
    fen: chessBeforeMove.fen(),
    comment: input.comment,
    planTitle: input.planTitle,
    branchReason: input.branchReason,
    evalCp: input.evalCp ?? 0,
    arrows: input.arrows ?? [],
    highlights: input.highlights ?? [],
    isSideline,
    parentId,
    children: [],
  };

  nodeMap[id] = node;

  if (input.next) {
    const nextChess = new Chess(node.fen);
    const mainChild = instantiateMoveNodeWithPly(
      input.next,
      nextChess,
      id,
      false,
      nodeMap,
      ply + 1
    );
    node.children.push(mainChild);

    // Any sidelines attached to input.next are alternatives at ply + 1 from node.fen!
    if (input.next.sidelines) {
      for (const side of input.next.sidelines) {
        const sideChess = new Chess(node.fen);
        const sideNode = instantiateMoveNodeWithPly(
          side,
          sideChess,
          id,
          true,
          nodeMap,
          ply + 1
        );
        node.children.push(sideNode);
      }
    }
  }

  return node;
}

function buildFrenchLines(): FrenchLine[] {
  nodeCounter = 0;
  return LINE_DEFINITIONS.map((def) => {
    const chess = new Chess();
    const startingFen = chess.fen();
    const nodeMap: Record<string, MoveNode> = {};
    const rootNode = instantiateMoveNodeWithPly(
      def.tree,
      chess,
      null,
      false,
      nodeMap,
      1
    );
    const rootMoves: MoveNode[] = [rootNode];
    if (def.tree.sidelines) {
      for (const side of def.tree.sidelines) {
        const sideChess = new Chess(startingFen);
        rootMoves.push(
          instantiateMoveNodeWithPly(side, sideChess, null, true, nodeMap, 1)
        );
      }
    }
    return {
      id: def.id,
      name: def.name,
      eco: def.eco,
      variation: def.variation,
      difficulty: def.difficulty,
      summary: def.summary,
      keyThemes: def.keyThemes,
      startingFen,
      rootMoves,
      nodeMap,
    };
  });
}

export const FRENCH_LINES: FrenchLine[] = buildFrenchLines();

export function normalizeFenKey(fen: string): string {
  // Position + side to move + castling + en-passant (ignore halfmove & fullmove)
  return fen.split(' ').slice(0, 4).join(' ');
}

function buildBookIndex(): Map<string, BookPositionEntry> {
  const index = new Map<string, BookPositionEntry>();

  const registerTransition = (
    fenBefore: string,
    san: string,
    eco: string,
    name: string,
    comment: string,
    isMain: boolean
  ) => {
    const key = normalizeFenKey(fenBefore);
    const existing = index.get(key);
    if (!existing) {
      index.set(key, {
        eco,
        name,
        expectedMoves: [{ san, comment, isMain }],
      });
    } else {
      if (!existing.expectedMoves.some((m) => m.san === san)) {
        existing.expectedMoves.push({ san, comment, isMain });
      }
    }
  };

  for (const line of FRENCH_LINES) {
    const walk = (node: MoveNode, fenBefore: string) => {
      registerTransition(
        fenBefore,
        node.san,
        line.eco,
        line.name,
        node.comment,
        !node.isSideline
      );
      for (const child of node.children) {
        walk(child, node.fen);
      }
    };

    for (const root of line.rootMoves) {
      walk(root, line.startingFen);
    }
  }

  return index;
}

export const FRENCH_BOOK_INDEX: Map<string, BookPositionEntry> = buildBookIndex();

export function lookupBookMove(
  fenBefore: string,
  sanPlayed: string
): { isBook: boolean; eco?: string; bookName?: string; bookComment?: string; bookAlternatives: string[] } {
  const entry = FRENCH_BOOK_INDEX.get(normalizeFenKey(fenBefore));
  if (!entry) {
    return { isBook: false, bookAlternatives: [] };
  }
  const matched = entry.expectedMoves.find((m) => m.san === sanPlayed);
  return {
    isBook: Boolean(matched),
    eco: entry.eco,
    bookName: entry.name,
    bookComment: matched?.comment,
    bookAlternatives: entry.expectedMoves.map((m) => m.san),
  };
}

export function getMainLineNodes(line: FrenchLine): MoveNode[] {
  const result: MoveNode[] = [];
  let current: MoveNode | undefined = line.rootMoves[0];
  while (current) {
    result.push(current);
    current = current.children.find((c) => !c.isSideline) ?? current.children[0];
  }
  return result;
}

export function getPathToNode(line: FrenchLine, nodeId: string): MoveNode[] {
  const path: MoveNode[] = [];
  let current: MoveNode | undefined = line.nodeMap[nodeId];
  while (current) {
    path.unshift(current);
    current = current.parentId ? line.nodeMap[current.parentId] : undefined;
  }
  return path;
}

export const KEY_IDEA_LESSONS: KeyIdeaLesson[] = [
  {
    id: 'c5-break',
    title: 'The ...c5 Chain Break',
    category: 'Pawn Structure',
    summary:
      'Whenever White locks the center with e5, the d4 pawn becomes the base of White’s pawn chain. Black must attack d4 immediately with ...c5, followed by ...Nc6 and ...Qb6.',
    fen: 'rnbqkbnr/pp3ppp/4p3/2ppP3/3P4/2P5/PP3PPP/RNBQKBNR b KQkq - 0 4',
    arrows: [
      { from: 'c5', to: 'd4', color: 'green' },
      { from: 'b8', to: 'c6', color: 'blue' },
      { from: 'd8', to: 'b6', color: 'blue' },
    ],
    highlights: [
      { square: 'd4', color: 'red' },
      { square: 'c5', color: 'green' },
    ],
    moveSequence: [
      { san: 'Nc6', note: 'Adds a second attacker to d4.' },
      { san: 'Nf3', note: 'White bolsters d4 with a piece.' },
      { san: 'Qb6', note: 'Third attacker on d4 while eyeing b2.' },
    ],
  },
  {
    id: 'f6-break',
    title: 'The ...f6 Counter-Break',
    category: 'Dynamic Counterplay',
    summary:
      'In closed structures (like the Steinitz or Closed Tarrasch), attacking the base (d4) alone isn’t enough—Black strikes the tip of the chain (e5) with ...f6 to open the f-file and dismantle White’s space.',
    fen: 'r1bqkb1r/pp1n2pp/2n1p3/3pP3/3P4/3B4/PP1NNPPP/R1BQK2R b KQkq - 0 8',
    arrows: [
      { from: 'f7', to: 'f6', color: 'green' },
      { from: 'f8', to: 'f6', color: 'blue' },
    ],
    highlights: [
      { square: 'e5', color: 'red' },
      { square: 'f7', color: 'green' },
    ],
    moveSequence: [
      { san: 'f6', note: 'Strikes directly at e5!' },
      { san: 'exf6', note: 'If White captures, Black’s pieces spring to life.' },
      { san: 'Nxf6', note: 'Opens the e5 outpost and activates the rook after ...Bd6 and ...O-O.' },
    ],
  },
  {
    id: 'bad-bishop-solution',
    title: 'Solving the “Bad” c8 Bishop',
    category: 'Piece Strategy',
    summary:
      'Because 1...e6 blocks the c8-h3 diagonal, Black’s light-squared bishop is famously cramped. In the Advance Variation, Black solves this by trading it off via ...Bd7-b5 for White’s good f1 bishop!',
    fen: 'r2qkbnr/pp1b1ppp/1qn1p3/3pP3/3P4/2P2N2/PP2BPPP/RNBQK2R b KQkq - 2 7',
    arrows: [
      { from: 'd7', to: 'b5', color: 'green' },
      { from: 'b5', to: 'e2', color: 'blue' },
    ],
    highlights: [
      { square: 'd7', color: 'green' },
      { square: 'e2', color: 'amber' },
    ],
    moveSequence: [
      { san: 'Na5', note: 'Clears or prepares queenside control—or immediately ...Bb5!' },
      { san: 'O-O', note: 'White castles kingside.' },
      { san: 'Bb5', note: 'Black offers to trade the bad c8 bishop for White’s active e2 bishop.' },
    ],
  },
  {
    id: 'nh6-f5-maneuver',
    title: 'The ...Nh6–f5 Outpost',
    category: 'Piece Maneuver',
    summary:
      'In the Advance French, developing the g8 knight to e7 blocks the f8 bishop, and f6 isn’t available. Instead, Black routes the knight via h6 to f5, targeting d4 and g3.',
    fen: 'r1b1kbnr/pp3ppp/1qn1p3/3pP3/3P4/5N2/PP2BPPP/RNBQK2R b KQkq - 0 7',
    arrows: [
      { from: 'g8', to: 'h6', color: 'green' },
      { from: 'h6', to: 'f5', color: 'green' },
      { from: 'f5', to: 'd4', color: 'blue' },
    ],
    highlights: [
      { square: 'f5', color: 'green' },
      { square: 'd4', color: 'red' },
    ],
    moveSequence: [
      { san: 'Nh6', note: 'Heads toward f5 without blocking the f8 bishop.' },
      { san: 'O-O', note: 'If Bxh6 gxh6, Black gets the bishop pair and semi-open g-file.' },
      { san: 'Nf5', note: 'Lands on a prime outpost attacking d4!' },
    ],
  },
  {
    id: 'winawer-dark-squares',
    title: 'Winawer Dark-Square Siege',
    category: 'Asymmetric Play',
    summary:
      'After ...Bxc3+ bxc3, White’s queenside pawns are permanently weakened. Black plants pieces on c4 and a4 (via ...Qa5, ...Bd7, ...Na5-c4) while attacking c3.',
    fen: 'r1b1k2r/pp3ppp/2n1p3/2ppP3/3P2Q1/P1P5/2P2PPP/R1B1KBNR b KQkq - 1 8',
    arrows: [
      { from: 'd8', to: 'a5', color: 'green' },
      { from: 'c6', to: 'a5', color: 'blue' },
      { from: 'a5', to: 'c4', color: 'blue' },
    ],
    highlights: [
      { square: 'c3', color: 'red' },
      { square: 'c4', color: 'green' },
    ],
    moveSequence: [
      { san: 'Qa5', note: 'Attacks c3 and pins the a3 pawn if needed.' },
      { san: 'Bd2', note: 'White defends c3.' },
      { san: 'c4', note: 'Locks down the queenside structure and seals c3 as a permanent target.' },
    ],
  },
];
