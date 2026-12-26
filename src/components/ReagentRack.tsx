import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { getSpecies, type SpeciesCategory } from '../chemistry/species';
import { FormulaText } from './FormulaText';

export type RackFilter = 'all' | 'element' | 'acid_base' | 'salt' | 'oxide';

interface ReagentRackProps {
  discovered: string[];
  newlyAdded: string[];
  beakerContents: string[];
  onAddToBeaker: (formula: string) => void;
  onDragStartFormula: (formula: string) => void;
  onDragEndFormula: () => void;
  onOpenLibrary: () => void;
}

const FILTER_TABS: { id: RackFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'element', label: '单质' },
  { id: 'acid_base', label: '酸碱' },
  { id: 'salt', label: '盐' },
  { id: 'oxide', label: '氧化物' },
];

function matchesFilter(cat: SpeciesCategory, filter: RackFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'element') return cat === 'metal' || cat === 'nonmetal' || cat === 'noble_gas';
  if (filter === 'acid_base') return cat === 'acid' || cat === 'base' || cat === 'water';
  if (filter === 'salt') return cat === 'salt';
  return (
    cat === 'oxide_basic' ||
    cat === 'oxide_acidic' ||
    cat === 'oxide_amphoteric' ||
    cat === 'oxide_neutral' ||
    cat === 'peroxide' ||
    cat === 'hydride'
  );
}

const PHASE_LABEL: Record<string, string> = {
  s: '固',
  l: '液',
  g: '气',
  aq: '溶',
};

export function ReagentRack({
  discovered,
  newlyAdded,
  beakerContents,
  onAddToBeaker,
  onDragStartFormula,
  onDragEndFormula,
  onOpenLibrary,
}: ReagentRackProps) {
  const [filter, setFilter] = useState<RackFilter>('all');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = discovered
      .map((f) => getSpecies(f))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .filter((s) => matchesFilter(s.category, filter))
      .filter((s) => {
        if (!q) return true;
        return s.formula.toLowerCase().includes(q) || s.nameZh.includes(q);
      });
    if (newlyAdded.length === 0) return list;
    return [...list].sort((a, b) => {
      const aNew = newlyAdded.includes(a.formula) ? 0 : 1;
      const bNew = newlyAdded.includes(b.formula) ? 0 : 1;
      return aNew - bNew;
    });
  }, [discovered, filter, query, newlyAdded]);

  const handleDragStart = (e: React.DragEvent<HTMLButtonElement>, formula: string) => {
    e.dataTransfer.setData('text/plain', formula);
    e.dataTransfer.effectAllowed = 'copy';
    onDragStartFormula(formula);
  };

  return (
    <aside
      aria-label="试剂物质栏"
      className="liquid-glass flex h-full min-h-0 flex-col rounded-[24px] p-4"
    >
      <div className="flex items-center justify-between gap-2 pb-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#142131]">
            物质栏
          </h2>
          <p className="mt-0.5 text-[12px] text-[#5c7187]">
            <span className="font-mono tabular-nums">{discovered.length}</span> 种可用 · 拖拽或点击投入
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenLibrary}
          className="liquid-chip-btn shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-[12px] font-medium text-[#0c6fd6]"
        >
          元素库
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-2.5">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#73879c]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="检索化学式或名称"
          aria-label="检索化学式或名称"
          className="w-full rounded-xl border border-white/80 bg-white/60 py-1.5 pl-8 pr-3 text-[13px] text-[#142131] placeholder:text-[#7c90a5] focus:border-[#0c6fd6]/50 focus:bg-white/85 focus:outline-none"
        />
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="物质分类"
        className="mb-3 flex items-center gap-1 rounded-xl bg-slate-200/45 p-1"
      >
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`flex-1 whitespace-nowrap rounded-lg px-2 py-1 text-[12px] font-medium transition-all ${
                active
                  ? 'bg-white/95 text-[#142131] shadow-[0_2px_6px_-2px_rgba(20,33,49,0.16)]'
                  : 'text-[#556a80] hover:text-[#142131]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Formula Grid — purely typographic chemical formulas, no textures */}
      <div className="glass-scroll min-h-0 flex-1 overflow-y-auto pr-1">
        {items.length === 0 ? (
          <div className="flex h-36 flex-col items-center justify-center text-center text-[13px] text-[#6d8196]">
            <p>没有匹配的物质</p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setQuery('');
              }}
              className="mt-2 text-[12px] font-medium text-[#0c6fd6] hover:underline"
            >
              清除筛选
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {items.map((sp) => {
              const inBeaker = beakerContents.includes(sp.formula);
              const isNew = newlyAdded.includes(sp.formula);
              return (
                <button
                  key={sp.formula}
                  type="button"
                  draggable
                  onDragStart={(e) => handleDragStart(e, sp.formula)}
                  onDragEnd={onDragEndFormula}
                  onClick={() => onAddToBeaker(sp.formula)}
                  aria-label={`添加 ${sp.nameZh} ${sp.formula} 到烧杯`}
                  className={`liquid-chip-btn group relative flex min-h-[64px] cursor-grab flex-col items-start justify-between rounded-2xl px-3 py-2.5 text-left active:cursor-grabbing ${
                    inBeaker
                      ? 'ring-1 ring-[#0c6fd6]/55 bg-white/90'
                      : isNew
                        ? 'ring-1 ring-[#0f8b6d]/45'
                        : ''
                  }`}
                >
                  <div className="flex w-full items-baseline justify-between gap-1">
                    <FormulaText
                      formula={sp.formula}
                      className="text-[16px] font-semibold text-[#142131] group-hover:text-[#0c6fd6]"
                    />
                    <span className="text-[11px] font-medium text-[#708499]">
                      {PHASE_LABEL[sp.phase]}
                    </span>
                  </div>
                  <div className="flex w-full items-center justify-between gap-1 text-[11px] text-[#5c7187]">
                    <span className="truncate">{sp.nameZh}</span>
                    {isNew && (
                      <span className="shrink-0 font-medium text-[#0c7a5f]">新发现</span>
                    )}
                    {!isNew && inBeaker && (
                      <span className="shrink-0 font-medium text-[#0c6fd6]">已投入</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
