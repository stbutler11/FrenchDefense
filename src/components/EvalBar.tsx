import React from 'react';
import { formatEval } from '../chess/engine';

interface EvalBarProps {
  evalCp: number;
  orientation: 'w' | 'b';
}

export const EvalBar: React.FC<EvalBarProps> = ({ evalCp, orientation }) => {
  const clamped = Math.max(-1000, Math.min(1000, evalCp));
  const whitePct =
    Math.abs(evalCp) > 25000
      ? evalCp > 0
        ? 98
        : 2
      : Math.round(50 + 46 * Math.tanh(clamped / 380));

  const label = formatEval(evalCp);
  const whiteAdvantage = evalCp >= 0;

  const whiteGrow = Math.max(4, whitePct);
  const blackGrow = Math.max(4, 100 - whitePct);

  return (
    <div
      className="flex flex-col w-7 shrink-0 rounded-md overflow-hidden border border-stone-300 bg-[#252826] select-none self-stretch"
      aria-label={`Position evaluation ${label}`}
      data-testid="eval-bar"
    >
      {orientation === 'b' ? (
        <>
          <div
            className="bg-[#F5F4EE] transition-all duration-200 ease-out flex items-start justify-center pt-1.5 overflow-hidden"
            style={{ flexGrow: whiteGrow, flexBasis: 0 }}
          >
            {whiteAdvantage && (
              <span className="text-[10px] font-mono-tabular font-semibold text-stone-800 leading-none">
                {label}
              </span>
            )}
          </div>
          <div
            className="bg-[#252826] transition-all duration-200 ease-out flex items-end justify-center pb-1.5 overflow-hidden"
            style={{ flexGrow: blackGrow, flexBasis: 0 }}
          >
            {!whiteAdvantage && (
              <span className="text-[10px] font-mono-tabular font-semibold text-stone-100 leading-none">
                {label}
              </span>
            )}
          </div>
        </>
      ) : (
        <>
          <div
            className="bg-[#252826] transition-all duration-200 ease-out flex items-start justify-center pt-1.5 overflow-hidden"
            style={{ flexGrow: blackGrow, flexBasis: 0 }}
          >
            {!whiteAdvantage && (
              <span className="text-[10px] font-mono-tabular font-semibold text-stone-100 leading-none">
                {label}
              </span>
            )}
          </div>
          <div
            className="bg-[#F5F4EE] transition-all duration-200 ease-out flex items-end justify-center pb-1.5 overflow-hidden"
            style={{ flexGrow: whiteGrow, flexBasis: 0 }}
          >
            {whiteAdvantage && (
              <span className="text-[10px] font-mono-tabular font-semibold text-stone-800 leading-none">
                {label}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
};
