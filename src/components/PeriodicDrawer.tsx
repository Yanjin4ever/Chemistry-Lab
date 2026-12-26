import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ELEMENT_LIST } from '../chemistry/elements';
import { getAllRegisteredSpecies, getSpeciesElements } from '../chemistry/species';
import type { ReactionResult } from '../chemistry/engine';
import { FormulaText } from './FormulaText';

interface PeriodicDrawerProps {
  open: boolean;
  initialTab: 'elements' | 'history';
  discovered: string[];
  history: ReactionResult[];
  onClose: () => void;
  onUnlockAndAdd: (formula: string) => void;
}

const CAT_COLOR: Record<string, string> = {
  alkali: 'bg-[#f4e5e1] text-[#8d3826]',
  alkaline_earth: 'bg-[#f4eee0] text-[#856224]',
  transition: 'bg-[#e3edf7] text-[#285382]',
  post_transition: 'bg-[#e7eef3] text-[#3c566b]',
  metalloid: 'bg-[#e2f0ea] text-[#24634c]',
  nonmetal: 'bg-[#e5f1fa] text-[#175e8c]',
  halogen: 'bg-[#edf2de] text-[#4f6920]',
  noble_gas: 'bg-[#ebe8f5] text-[#4e417d]',
};

export function PeriodicDrawer({
  open,
  initialTab,
  discovered,
  history,
  onClose,
  onUnlockAndAdd,
}: PeriodicDrawerProps) {
  const [tab, setTab] = useState<'elements' | 'history'>(initialTab);
  const [selectedEl, setSelectedEl] = useState<string>('Au');

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const allSpecies = useMemo(() => getAllRegisteredSpecies(), []);
  const elementSpecies = useMemo(() => {
    return allSpecies
      .filter((s) => getSpeciesElements(s.formula).includes(selectedEl))
      .sort((a, b) => a.formula.length - b.formula.length);
  }, [allSpecies, selectedEl]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tab === 'elements' ? '元素与试剂库' : '反应日志'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/24 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-white/95 bg-[#f4f8fd]/97 shadow-[0_24px_60px_-20px_rgba(20,38,64,0.34),inset_0_1px_0_rgba(255,255,255,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/70 px-5 py-3.5">
          <div className="flex items-center gap-1 rounded-xl bg-slate-200/50 p-1">
            <button
              type="button"
              onClick={() => setTab('elements')}
              className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-all ${
                tab === 'elements'
                  ? 'bg-white text-[#142131] shadow-sm'
                  : 'text-[#556a80] hover:text-[#142131]'
              }`}
            >
              32 种元素试剂库
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-all ${
                tab === 'history'
                  ? 'bg-white text-[#142131] shadow-sm'
                  : 'text-[#556a80] hover:text-[#142131]'
              }`}
            >
              反应日志 · <span className="font-mono tabular-nums">{history.length}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭窗口"
            className="liquid-chip-btn flex h-9 w-9 items-center justify-center rounded-xl text-[#475d73]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Body */}
        {tab === 'elements' ? (
          <div className="glass-scroll flex-1 overflow-y-auto p-5">
            <p className="mb-3 text-[12px] text-[#5c7187]">
              包含前 20 号全部元素及 Au、Ag、Cu、Fe、Zn、Pb、Ba、Pt、Mn、Hg、I、Br。点击任意元素提取对应试剂至物质栏与烧杯。
            </p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {ELEMENT_LIST.map((el) => {
                const active = selectedEl === el.symbol;
                return (
                  <button
                    key={el.symbol}
                    type="button"
                    onClick={() => setSelectedEl(el.symbol)}
                    className={`flex flex-col items-start rounded-2xl border p-2.5 text-left transition-all ${
                      CAT_COLOR[el.category] ?? 'bg-white/70 text-[#142131]'
                    } ${
                      active
                        ? 'border-[#0c6fd6] ring-2 ring-[#0c6fd6]/30'
                        : 'border-white/70 hover:border-[#0c6fd6]/40'
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-75">{el.atomicNumber}</span>
                    <span className="font-mono text-[17px] font-semibold leading-tight">
                      {el.symbol}
                    </span>
                    <span className="text-[11px] opacity-85">{el.nameZh}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 border-t border-slate-200/70 pt-4">
              <div className="mb-3 flex items-baseline justify-between">
                <h3 className="text-[14px] font-semibold text-[#142131]">
                  含 <span className="font-mono">{selectedEl}</span> 的可用试剂
                </h3>
                <span className="text-[12px] text-[#6c7f94]">
                  共 <span className="font-mono tabular-nums">{elementSpecies.length}</span> 种
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {elementSpecies.map((sp) => {
                  const unlocked = discovered.includes(sp.formula);
                  return (
                    <button
                      key={sp.formula}
                      type="button"
                      onClick={() => {
                        onUnlockAndAdd(sp.formula);
                        onClose();
                      }}
                      className="liquid-chip-btn flex flex-col items-start rounded-2xl px-3 py-2.5 text-left"
                    >
                      <div className="flex w-full items-baseline justify-between gap-1">
                        <FormulaText formula={sp.formula} className="text-[15px] font-semibold text-[#142131]" />
                        <span className="text-[11px] text-[#0c6fd6]">
                          {unlocked ? '投入' : '解锁'}
                        </span>
                      </div>
                      <span className="mt-0.5 text-[11px] text-[#5c7187]">{sp.nameZh}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="glass-scroll flex-1 overflow-y-auto p-5">
            {history.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-[13px] text-[#6d8196]">
                尚未记录任何反应，回到实验台混合试剂并点击「开始反应」。
              </div>
            ) : (
              <div className="space-y-2.5">
                {history.map((item, idx) => (
                  <div
                    key={`${item.id}-${idx}`}
                    className="liquid-glass-subtle flex flex-col gap-1.5 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-[15px] font-semibold text-[#142131]">
                        {item.equation.reactants.map((r, i) => (
                          <React.Fragment key={`hr-${r.formula}`}>
                            {i > 0 && <span className="text-[#6c7f94]">+</span>}
                            <span>
                              {r.coeff > 1 && <span className="mr-0.5 font-mono text-[#0c6fd6]">{r.coeff}</span>}
                              <FormulaText formula={r.formula} />
                            </span>
                          </React.Fragment>
                        ))}
                        <span className="mx-1 text-[#5c7187]">→</span>
                        {item.equation.products.map((p, i) => (
                          <React.Fragment key={`hp-${p.formula}`}>
                            {i > 0 && <span className="text-[#6c7f94]">+</span>}
                            <span>
                              {p.coeff > 1 && <span className="mr-0.5 font-mono text-[#0c6fd6]">{p.coeff}</span>}
                              <FormulaText formula={p.formula} marker={item.productMarkers[p.formula]} />
                            </span>
                          </React.Fragment>
                        ))}
                      </div>
                      <div className="mt-1 text-[12px] text-[#5c7187]">
                        {item.type}
                        {item.conditionLabel ? ` · ${item.conditionLabel}` : ''}
                      </div>
                    </div>
                    <div className="shrink-0 font-mono text-[13px] font-semibold tabular-nums">
                      <span className={item.exothermic ? 'text-[#c84624]' : 'text-[#0a6da8]'}>
                        ΔH {item.deltaH > 0 ? `+${item.deltaH.toFixed(1)}` : item.deltaH.toFixed(1)} kJ/mol
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
