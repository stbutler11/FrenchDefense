import React, { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { KEY_IDEA_LESSONS } from '../chess/repertoire';
import type { KeyIdeaLesson } from '../chess/types';
import { BoardTheme, ChessBoard } from './ChessBoard';

interface KeyIdeasGuideProps {
  boardTheme: BoardTheme;
}

export const KeyIdeasGuide: React.FC<KeyIdeasGuideProps> = ({ boardTheme }) => {
  const [selectedId, setSelectedId] = useState<string>(KEY_IDEA_LESSONS[0].id);
  const [step, setStep] = useState<number>(0);

  const activeLesson: KeyIdeaLesson = useMemo(
    () => KEY_IDEA_LESSONS.find((l) => l.id === selectedId) ?? KEY_IDEA_LESSONS[0],
    [selectedId]
  );

  const boardState = useMemo(() => {
    const chess = new Chess(activeLesson.fen);
    let lastMove: { from: string; to: string } | null = null;
    for (let i = 0; i < step; i++) {
      const m = chess.move(activeLesson.moveSequence[i].san);
      if (m) lastMove = { from: m.from, to: m.to };
    }
    return {
      fen: chess.fen(),
      lastMove,
      arrows: step === 0 ? activeLesson.arrows : [],
      highlights: step === 0 ? activeLesson.highlights : [],
      note:
        step > 0
          ? activeLesson.moveSequence[step - 1].note
          : activeLesson.summary,
    };
  }, [activeLesson, step]);

  const selectLesson = (id: string) => {
    setSelectedId(id);
    setStep(0);
  };

  return (
    <div className="space-y-6" data-testid="key-ideas-guide">
      <section className="bg-white border border-stone-200 rounded-lg p-4 space-y-3">
        <div>
          <h1 className="text-xl font-semibold text-stone-900">
            Foundational French Defence Concepts
          </h1>
          <p className="text-sm text-stone-600">
            Before memorizing move 12 of a sharp line, master the recurring pawn breaks and piece reroutes that power every French variation.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {KEY_IDEA_LESSONS.map((lesson) => {
            const isSel = lesson.id === activeLesson.id;
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => selectLesson(lesson.id)}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  isSel
                    ? 'border-[#1B4332] bg-[#1B4332]/[0.05]'
                    : 'border-stone-200 bg-white hover:bg-stone-50'
                }`}
              >
                <div className="text-[11px] text-stone-500 font-medium">
                  {lesson.category}
                </div>
                <div className="text-sm font-semibold text-stone-900 mt-0.5 leading-snug">
                  {lesson.title}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white border border-stone-200 rounded-lg p-4 sm:p-5 space-y-4">
          <div className="max-w-[540px] mx-auto space-y-3">
            <ChessBoard
              fen={boardState.fen}
              orientation="b"
              interactive={false}
              lastMove={boardState.lastMove}
              arrows={boardState.arrows}
              highlights={boardState.highlights}
              theme={boardTheme}
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  disabled={step === 0}
                  className="px-3 py-1.5 rounded-md border border-stone-200 hover:bg-stone-100 disabled:opacity-40 text-xs font-medium text-stone-700 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0}
                  className="p-2 rounded-md border border-stone-200 hover:bg-stone-100 disabled:opacity-40 text-stone-700 cursor-pointer"
                  aria-label="Previous concept step"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStep((s) =>
                      Math.min(activeLesson.moveSequence.length, s + 1)
                    )
                  }
                  disabled={step >= activeLesson.moveSequence.length}
                  className="px-3.5 py-1.5 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  Next Step
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="text-xs font-mono-tabular text-stone-500">
                Step {step}/{activeLesson.moveSequence.length}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-stone-200 rounded-lg p-5 space-y-4">
          <div>
            <div className="text-xs font-medium text-stone-500">
              {activeLesson.category}
            </div>
            <h2 className="text-lg font-semibold text-stone-900 mt-0.5">
              {activeLesson.title}
            </h2>
          </div>

          <p className="text-sm text-stone-700 leading-relaxed">
            {boardState.note}
          </p>

          <div className="pt-3 border-t border-stone-100 space-y-2">
            <div className="text-xs font-semibold text-stone-800">
              Demonstrative Sequence
            </div>
            <div className="space-y-1.5">
              {activeLesson.moveSequence.map((item, idx) => {
                const isDone = step >= idx + 1;
                return (
                  <button
                    key={`${item.san}-${idx}`}
                    type="button"
                    onClick={() => setStep(idx + 1)}
                    className={`w-full text-left p-2.5 rounded-md border transition-colors cursor-pointer flex items-start gap-3 ${
                      step === idx + 1
                        ? 'border-[#1B4332] bg-[#1B4332]/[0.05]'
                        : isDone
                          ? 'border-stone-200 bg-stone-50'
                          : 'border-stone-200 bg-white hover:bg-stone-50'
                    }`}
                  >
                    <span className="font-mono-tabular text-xs font-semibold text-[#1B4332] shrink-0 mt-0.5">
                      {idx + 1}. {item.san}
                    </span>
                    <span className="text-xs text-stone-600">{item.note}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
