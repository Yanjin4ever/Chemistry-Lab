import React from 'react';

interface FormulaTextProps {
  formula: string;
  className?: string;
  marker?: 'gas' | 'precipitate' | 'none';
}

/**
 * Renders chemical formulas like "Pb(NO3)2" or "Fe2(SO4)3" with crisp typographic subscripts.
 */
export function FormulaText({ formula, className = '', marker }: FormulaTextProps) {
  const parts: React.ReactNode[] = [];
  let i = 0;

  while (i < formula.length) {
    const ch = formula[i];
    if (/\d/.test(ch)) {
      let digits = '';
      while (i < formula.length && /\d/.test(formula[i])) {
        digits += formula[i++];
      }
      parts.push(
        <sub key={i} className="text-[0.72em] leading-none align-baseline relative top-[0.22em] font-medium">
          {digits}
        </sub>
      );
    } else {
      let text = '';
      while (i < formula.length && !/\d/.test(formula[i])) {
        text += formula[i++];
      }
      parts.push(<React.Fragment key={i}>{text}</React.Fragment>);
    }
  }

  return (
    <span className={`font-mono tracking-[-0.015em] ${className}`}>
      {parts}
      {marker === 'gas' && <span className="ml-0.5 text-[0.82em] opacity-80">↑</span>}
      {marker === 'precipitate' && <span className="ml-0.5 text-[0.82em] opacity-80">↓</span>}
    </span>
  );
}
