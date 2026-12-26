import React from 'react';
import { Flame, Zap } from 'lucide-react';
import type { EngineOutput, ReactionResult } from '../chemistry/engine';
import { FormulaText } from './FormulaText';

interface ReactionPanelProps {
  heating: boolean;
  onToggleHeating: () => void;
  temperatureC: number;
  powerOn: boolean;
  onTogglePower: () => void;
  voltage: number;
  onChangeVoltage: (v: number) => void;
  output: EngineOutput | null;
  lastReaction: ReactionResult | null;
  isReacting: boolean;
  reactionProgress: number;
  onOpenHistory: () => void;
  historyCount: number;
}

export function ReactionPanel({
  heating,
  onToggleHeating,
  temperatureC,
  powerOn,
  onTogglePower,
  voltage,
  onChangeVoltage,
  output,
  lastReaction,
  isReacting,
  reactionProgress,
  onOpenHistory,
  historyCount,
}: ReactionPanelProps) {
  const rxn = lastReaction;
  const enthalpyRatio = rxn ? Math.min(1, Math.abs(rxn.deltaH) / 900) : 0;
  const rateRatio = rxn ? Math.min(1, rxn.rate / 6) : 0;

  return (
    <aside
      aria-label="实验条件与反应详情"
      className="flex h-full min-h-0 flex-col gap-3"
    >
      {/* Auxiliary Equipment Panel */}
      <section className="liquid-glass rounded-[24px] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#142131]">
            辅助器材
          </h2>
          <button
            type="button"
            onClick={onOpenHistory}
            className="whitespace-nowrap text-[12px] font-medium text-[#0c6fd6] hover:underline"
          >
            反应日志 · <span className="font-mono tabular-nums">{historyCount}</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {/* Alcohol Lamp */}
          <div className="liquid-glass-subtle rounded-2xl p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                    heating
                      ? 'bg-[#ea6d30]/15 text-[#c84d14]'
                      : 'bg-slate-200/60 text-[#5c7187]'
                  }`}
                >
                  <Flame className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[#142131]">酒精灯</div>
                  <div className="font-mono text-[12px] tabular-nums text-[#5c7187]">
                    {Math.round(temperatureC)} °C
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-pressed={heating}
                onClick={onToggleHeating}
                className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-[12px] font-semibold transition-all ${
                  heating
                    ? 'bg-[#d9532f] text-white shadow-[0_6px_14px_-6px_rgba(217,83,47,0.7)]'
                    : 'liquid-chip-btn text-[#2b4056]'
                }`}
              >
                {heating ? '关闭加热' : '开启加热'}
              </button>
            </div>
            {/* Temperature bar */}
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, ((temperatureC - 20) / 140) * 100)}%`,
                  background: heating
                    ? 'linear-gradient(90deg, #f3a13b 0%, #d9532f 100%)'
                    : 'linear-gradient(90deg, #8ec0ec 0%, #5b9bd5 100%)',
                }}
              />
            </div>
          </div>

          {/* DC Power Supply */}
          <div className="liquid-glass-subtle rounded-2xl p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                    powerOn
                      ? 'bg-[#0c6fd6]/15 text-[#0c6fd6]'
                      : 'bg-slate-200/60 text-[#5c7187]'
                  }`}
                >
                  <Zap className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[#142131]">直流电源</div>
                  <div className="font-mono text-[12px] tabular-nums text-[#5c7187]">
                    {powerOn ? `${voltage.toFixed(1)} V` : '待机'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-pressed={powerOn}
                onClick={onTogglePower}
                className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-[12px] font-semibold transition-all ${
                  powerOn
                    ? 'bg-[#0c6fd6] text-white shadow-[0_6px_14px_-6px_rgba(12,111,214,0.7)]'
                    : 'liquid-chip-btn text-[#2b4056]'
                }`}
              >
                {powerOn ? '断开电源' : '接通电源'}
              </button>
            </div>
            <div className="mt-2.5 flex items-center gap-2.5">
              <label htmlFor="voltage-slider" className="shrink-0 text-[11px] text-[#5c7187]">
                电压
              </label>
              <input
                id="voltage-slider"
                type="range"
                min={2}
                max={12}
                step={0.5}
                value={voltage}
                onChange={(e) => onChangeVoltage(parseFloat(e.target.value))}
                disabled={!powerOn}
                className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200/80 accent-[#0c6fd6] disabled:opacity-45"
              />
              <span className="w-10 text-right font-mono text-[11px] tabular-nums text-[#485b70]">
                {voltage.toFixed(1)}V
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Reaction Equation, Enthalpy & Rate Readout */}
      <section className="liquid-glass glass-scroll min-h-0 flex-1 overflow-y-auto rounded-[24px] p-4">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#142131]">
            反应分析
          </h2>
          {rxn && (
            <span className="text-[12px] font-medium text-[#5c7187]">
              {rxn.type}
            </span>
          )}
        </div>

        {/* Empty state */}
        {!output && (
          <div className="flex h-48 flex-col justify-center rounded-2xl border border-dashed border-slate-300/70 bg-white/35 p-4 text-[13px] leading-relaxed text-[#5c7187]">
            <p className="font-medium text-[#2c4157]">等待反应开始</p>
            <p className="mt-1.5">
              从左侧拖入至少一种物质至烧杯，点击「开始反应」查看配平方程式、反应热 ΔH 及速率变化。
            </p>
            <p className="mt-3 text-[12px] text-[#6d8196]">
              推荐尝试：CuSO₄ + NaOH · Pb(NO₃)₂ + KI · Na + H₂O · Au + HNO₃ + HCl
            </p>
          </div>
        )}

        {/* No reaction state */}
        {output && !output.reacted && (
          <div className="animate-glass-reveal rounded-2xl bg-white/55 p-4 text-[13px] leading-relaxed text-[#2c4157]">
            <div className="font-semibold text-[#6b4f2a]">未发生反应</div>
            <p className="mt-1.5 text-[#475d73]">{output.reasonZh}</p>
            {output.hintZh && (
              <p className="mt-2 text-[12px] font-medium text-[#0c6fd6]">
                {output.hintZh}
              </p>
            )}
          </div>
        )}

        {/* Valid reaction state */}
        {rxn && output?.reacted && (
          <div className="animate-glass-reveal space-y-4">
            {/* Balanced Equation */}
            <div className="liquid-glass-subtle rounded-2xl p-3.5">
              <div className="mb-1.5 text-[11px] font-medium text-[#6c7f94]">
                配平化学方程式
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-[16px] font-semibold leading-snug text-[#142131]">
                {rxn.equation.reactants.map((r, i) => (
                  <React.Fragment key={`r-${r.formula}`}>
                    {i > 0 && <span className="text-[#6c7f94]">+</span>}
                    <span className="inline-flex items-baseline">
                      {r.coeff > 1 && (
                        <span className="mr-0.5 font-mono text-[15px] text-[#0c6fd6]">
                          {r.coeff}
                        </span>
                      )}
                      <FormulaText formula={r.formula} />
                    </span>
                  </React.Fragment>
                ))}

                {/* Arrow with condition */}
                <span className="mx-1 inline-flex shrink-0 flex-col items-center justify-center">
                  {rxn.conditionLabel && (
                    <span className="mb-0.5 whitespace-nowrap text-[10px] font-medium leading-none text-[#4e657d]">
                      {rxn.conditionLabel}
                    </span>
                  )}
                  <svg
                    width="34"
                    height="10"
                    viewBox="0 0 34 10"
                    fill="none"
                    aria-hidden="true"
                    className="text-[#36506b]"
                  >
                    <path
                      d="M0 5H30M25 1.5L31 5L25 8.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>

                {rxn.equation.products.map((p, i) => (
                  <React.Fragment key={`p-${p.formula}`}>
                    {i > 0 && <span className="text-[#6c7f94]">+</span>}
                    <span className="inline-flex items-baseline">
                      {p.coeff > 1 && (
                        <span className="mr-0.5 font-mono text-[15px] text-[#0c6fd6]">
                          {p.coeff}
                        </span>
                      )}
                      <FormulaText
                        formula={p.formula}
                        marker={rxn.productMarkers[p.formula]}
                      />
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Enthalpy Change ΔH (Hess's Law) */}
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] font-medium text-[#5c7187]">
                  热量变化 ΔH° · {rxn.exothermic ? '放热反应' : '吸热反应'}
                </span>
                <span
                  className={`font-mono text-[16px] font-semibold tabular-nums ${
                    rxn.exothermic ? 'text-[#c84624]' : 'text-[#0a6da8]'
                  }`}
                >
                  {rxn.deltaH > 0 ? `+${rxn.deltaH.toFixed(1)}` : rxn.deltaH.toFixed(1)}
                  <span className="ml-1 text-[11px] font-normal text-[#6c7f94]">kJ/mol</span>
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(8, enthalpyRatio * 100)}%`,
                    background: rxn.exothermic
                      ? 'linear-gradient(90deg, #f39d42 0%, #d9532f 100%)'
                      : 'linear-gradient(90deg, #4db4e8 0%, #0b7ab8 100%)',
                  }}
                />
              </div>
            </div>

            {/* Reaction Rate Meter */}
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] font-medium text-[#5c7187]">
                  反应速率 · {rxn.rateLabelZh}
                </span>
                <span className="font-mono text-[15px] font-semibold tabular-nums text-[#142131]">
                  {rxn.rate.toFixed(2)}
                  <span className="ml-0.5 text-[11px] font-normal text-[#6c7f94]">×</span>
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(10, (isReacting ? Math.max(rateRatio, reactionProgress * rateRatio) : rateRatio) * 100)}%`,
                    background: 'linear-gradient(90deg, #3da0e8 0%, #0c6fd6 100%)',
                  }}
                />
              </div>
              {isReacting && (
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5c7187]">
                  <span>反应进行中</span>
                  <span className="font-mono tabular-nums">{Math.round(reactionProgress * 100)}%</span>
                </div>
              )}
            </div>

            {/* Mechanism */}
            <div className="border-t border-slate-200/80 pt-3">
              <div className="mb-1 text-[11px] font-medium text-[#6c7f94]">反应机理</div>
              <p className="text-[13px] leading-relaxed text-[#32475e]">
                {rxn.mechanismZh}
              </p>
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}
