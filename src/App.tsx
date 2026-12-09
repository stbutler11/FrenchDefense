import React, { useState } from 'react';
import { BoardTheme } from './components/ChessBoard';
import { GameAnalyzer } from './components/GameAnalyzer';
import { KeyIdeasGuide } from './components/KeyIdeasGuide';
import { LinesExplorer } from './components/LinesExplorer';
import { OpeningTrainer } from './components/OpeningTrainer';

type StudioTab = 'lines' | 'trainer' | 'analyze' | 'ideas';

const NAV_ITEMS: Array<{ id: StudioTab; label: string }> = [
  { id: 'lines', label: 'Lines' },
  { id: 'trainer', label: 'Trainer' },
  { id: 'analyze', label: 'Analyze' },
  { id: 'ideas', label: 'Key Ideas' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('lines');
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('sage');
  const [trainerLineId, setTrainerLineId] = useState<string | 'all'>('winawer-main');
  const [openImportSignal, setOpenImportSignal] = useState<number>(0);

  const handleStartDrillLine = (lineId: string) => {
    setTrainerLineId(lineId);
    setActiveTab('trainer');
  };

  const handleHeaderImportClick = () => {
    setActiveTab('analyze');
    setOpenImportSignal((n) => n + 1);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F3] text-[#18181B]">
      {/* Strict 3-Zone Top Bar Contract on Desktop; Compact Two-Row Navigation on Mobile */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-40">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-12 md:h-14 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('lines');
            }}
            className="font-display text-base sm:text-lg font-semibold tracking-tight text-stone-900 whitespace-nowrap shrink-0"
          >
            French Defence Studio
          </a>

          {/* Zone 2: Desktop 4 single-line navigation links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            aria-label="Primary studio sections"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#1B4332] border-[#1B4332] font-semibold'
                      : 'text-stone-600 border-transparent hover:text-stone-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleHeaderImportClick}
              className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Import PGN
            </button>
          </div>
        </div>

        {/* Mobile Navigation Strip */}
        <nav
          className="md:hidden border-t border-stone-100 px-4 h-10 flex items-center justify-between gap-2 text-xs font-medium"
          aria-label="Mobile studio sections"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-2 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-[#1B4332] border-[#1B4332] font-semibold'
                    : 'text-stone-600 border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-5">
        {activeTab === 'lines' && (
          <LinesExplorer
            boardTheme={boardTheme}
            onChangeBoardTheme={setBoardTheme}
            onStartDrillLine={handleStartDrillLine}
          />
        )}
        {activeTab === 'trainer' && (
          <OpeningTrainer
            initialLineId={trainerLineId}
            boardTheme={boardTheme}
          />
        )}
        {activeTab === 'analyze' && (
          <GameAnalyzer
            boardTheme={boardTheme}
            openImportSignal={openImportSignal}
          />
        )}
        {activeTab === 'ideas' && <KeyIdeasGuide boardTheme={boardTheme} />}
      </main>

      <footer className="border-t border-stone-200 bg-white/70">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
          <span>French Defence Studio · Interactive Repertoire, Trainer &amp; PGN Analyzer</span>
          <span>1. e4 e6 — Winawer, Classical, Advance, Tarrasch &amp; Rubinstein</span>
        </div>
      </footer>
    </div>
  );
}
