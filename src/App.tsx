import { useCallback, useEffect, useRef, useState } from 'react';
import { FlaskConical, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import { simulateReaction, type EngineOutput, type ReactionResult } from './chemistry/engine';
import { getSpecies, getStarterFormulas } from './chemistry/species';
import { BeakerCanvas } from './components/BeakerCanvas';
import { FormulaText } from './components/FormulaText';
import { PeriodicDrawer } from './components/PeriodicDrawer';
import { ReagentRack } from './components/ReagentRack';
import { ReactionPanel } from './components/ReactionPanel';
import { labAudio } from './utils/sound';

const STORAGE_KEY = 'crystal-chem-lab-v1';

interface PersistedState {
  discovered: string[];
  history: ReactionResult[];
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.discovered) && parsed.discovered.length > 0) {
        const valid = parsed.discovered.filter((f) => Boolean(getSpecies(f)));
        return {
          discovered: valid.length > 0 ? valid : getStarterFormulas(),
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { discovered: getStarterFormulas(), history: [] };
}

export default function App() {
  const initial = useRef<PersistedState>(loadState());
  const [discovered, setDiscovered] = useState<string[]>(initial.current.discovered);
  const [newlyAdded, setNewlyAdded] = useState<string[]>([]);
  const [history, setHistory] = useState<ReactionResult[]>(initial.current.history);

  const [beakerContents, setBeakerContents] = useState<string[]>([]);
  const [heating, setHeating] = useState(false);
  const [temperatureC, setTemperatureC] = useState(25);
  const [powerOn, setPowerOn] = useState(false);
  const [voltage, setVoltage] = useState(6);

  const [output, setOutput] = useState<EngineOutput | null>(null);
  const [lastReaction, setLastReaction] = useState<ReactionResult | null>(null);
  const [isReacting, setIsReacting] = useState(false);
  const [reactionProgress, setReactionProgress] = useState(0);

  const [isDragOver, setIsDragOver] = useState(false);
  const [dropPulse, setDropPulse] = useState(0);
  const [muted, setMuted] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'elements' | 'history'>('elements');
  const [mobileTab, setMobileTab] = useState<'rack' | 'stage' | 'info'>('stage');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const reactTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.body.dataset.state = isReacting ? 'reacting' : 'playing';
  }, [isReacting]);

  useEffect(() => {
    try {
      const payload: PersistedState = { discovered, history };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [discovered, history]);

  // Real-time temperature ramp based on alcohol lamp
  useEffect(() => {
    const id = window.setInterval(() => {
      setTemperatureC((prev) => {
        const target = heating ? 128 : 25;
        const delta = target - prev;
        if (Math.abs(delta) < 0.25) return target;
        return prev + delta * (heating ? 0.11 : 0.06);
      });
    }, 180);
    return () => window.clearInterval(id);
  }, [heating]);

  useEffect(() => {
    return () => {
      if (reactTimerRef.current) window.cancelAnimationFrame(reactTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const addToBeaker = useCallback(
    (formula: string) => {
      if (!getSpecies(formula)) return;
      setBeakerContents((prev) => {
        if (prev.includes(formula)) return prev;
        if (prev.length >= 6) {
          showNotice('烧杯最多同时容纳 6 种物质，请先清空或反应');
          return prev;
        }
        return [...prev, formula];
      });
      setDropPulse((p) => p + 1);
      labAudio.playClink();
    },
    [showNotice]
  );

  const unlockAndAdd = useCallback(
    (formula: string) => {
      if (!getSpecies(formula)) return;
      setDiscovered((prev) => (prev.includes(formula) ? prev : [...prev, formula]));
      addToBeaker(formula);
      setMobileTab('stage');
    },
    [addToBeaker]
  );

  const removeFromBeaker = useCallback((formula: string) => {
    setBeakerContents((prev) => prev.filter((f) => f !== formula));
  }, []);

  const clearBeaker = useCallback(() => {
    if (reactTimerRef.current) {
      window.cancelAnimationFrame(reactTimerRef.current);
      reactTimerRef.current = null;
    }
    setIsReacting(false);
    setReactionProgress(0);
    setBeakerContents([]);
    setOutput(null);
    setLastReaction(null);
  }, []);

  const triggerReaction = useCallback(() => {
    if (beakerContents.length === 0 || isReacting) return;

    const result = simulateReaction(beakerContents, {
      heating,
      temperatureC,
      powerOn,
      voltage,
    });
    setOutput(result);

    if (!result.reacted) {
      labAudio.playNoReaction();
      if (window.innerWidth < 1024) setMobileTab('info');
      return;
    }

    setLastReaction(result);
    setIsReacting(true);
    setReactionProgress(0);

    // Exothermic / endothermic temperature nudge
    setTemperatureC((t) =>
      Math.max(5, Math.min(180, t + (result.exothermic ? Math.min(28, Math.abs(result.deltaH) * 0.05) : -Math.min(12, Math.abs(result.deltaH) * 0.03))))
    );

    labAudio.playReactionFizz(
      result.rate,
      result.effects.includes('spark') || result.effects.includes('flame')
    );

    // Animation duration inversely proportional to kinetic reaction rate!
    const durationMs = Math.max(950, Math.min(3400, 3200 / Math.max(0.7, Math.sqrt(result.rate))));
    const start = performance.now();

    const step = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      setReactionProgress(p);
      if (p < 1) {
        reactTimerRef.current = window.requestAnimationFrame(step);
      } else {
        setIsReacting(false);
        reactTimerRef.current = null;

        // Add newly synthesized products to player's reagent bar
        const fresh: string[] = [];
        setDiscovered((prev) => {
          const next = [...prev];
          for (const pf of result.productFormulas) {
            if (!next.includes(pf) && getSpecies(pf)) {
              next.push(pf);
              fresh.push(pf);
            }
          }
          if (fresh.length > 0) {
            setNewlyAdded((old) => Array.from(new Set([...fresh, ...old])).slice(0, 6));
            showNotice(`生成并解锁新物质：${fresh.join('、')}`);
            labAudio.playDiscovery();
          }
          return next;
        });

        // Update history log without duplicating identical reaction IDs
        setHistory((prev) => {
          if (prev.some((h) => h.id === result.id)) return prev;
          return [result, ...prev];
        });

        // Keep catalysts & products inside the beaker so chains feel natural!
        setBeakerContents((prev) => {
          const remaining = prev.filter(
            (f) => !result.consumedReactants.includes(f) || f === result.catalyst
          );
          const merged = Array.from(new Set([...remaining, ...result.productFormulas]));
          return merged.slice(0, 6);
        });
      }
    };
    reactTimerRef.current = window.requestAnimationFrame(step);
  }, [beakerContents, heating, isReacting, powerOn, showNotice, temperatureC, voltage]);

  const resetProgress = useCallback(() => {
    clearBeaker();
    setHeating(false);
    setPowerOn(false);
    setTemperatureC(25);
    setDiscovered(getStarterFormulas());
    setNewlyAdded([]);
    setHistory([]);
    showNotice('已重置实验进度');
  }, [clearBeaker, showNotice]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      labAudio.muted = !m;
      return !m;
    });
  }, []);

  // Drag & drop handlers for beaker stage
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = () => setIsDragOver(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const formula = e.dataTransfer.getData('text/plain');
    if (formula) addToBeaker(formula);
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden px-3 pb-3 pt-2.5 sm:px-5 sm:pb-4 sm:pt-3">
      {/* Minimal Single-Row Header */}
      <header className="mb-2.5 flex shrink-0 items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-2.5">
          <div className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-xl text-[#0c6fd6]">
            <FlaskConical className="h-4.5 w-4.5" />
          </div>
          <h1 className="whitespace-nowrap text-[18px] font-semibold tracking-[-0.02em] text-[#142131]">
            晶析实验室
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 text-[12px] text-[#5c7187] sm:flex">
            <span>
              物质 <strong className="font-mono font-semibold tabular-nums text-[#142131]">{discovered.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              反应 <strong className="font-mono font-semibold tabular-nums text-[#142131]">{history.length}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? '开启音效' : '静音'}
            className="liquid-chip-btn flex h-9 w-9 items-center justify-center rounded-xl text-[#485b70]"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={resetProgress}
            aria-label="重置实验进度"
            className="liquid-chip-btn flex h-9 w-9 items-center justify-center rounded-xl text-[#485b70]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mobile Tab Switcher */}
      <nav
        aria-label="视图切换"
        className="mb-2.5 flex shrink-0 items-center gap-1 rounded-2xl bg-white/50 p-1 lg:hidden"
      >
        {[
          { id: 'rack', label: `物质栏 (${discovered.length})` },
          { id: 'stage', label: '实验烧杯' },
          { id: 'info', label: '器材与分析' },
        ].map((t) => {
          const active = mobileTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setMobileTab(t.id as 'rack' | 'stage' | 'info')}
              className={`flex-1 whitespace-nowrap rounded-xl py-1.5 text-[12px] font-medium transition-all ${
                active
                  ? 'bg-white text-[#142131] shadow-sm'
                  : 'text-[#5c7187]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* Main 3-Column Liquid Glass Workspace */}
      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 lg:grid-cols-[276px_minmax(0,1fr)_316px]">
        {/* Left: Reagent Inventory Rack */}
        <div className={`min-h-0 ${mobileTab === 'rack' ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'}`}>
          <ReagentRack
            discovered={discovered}
            newlyAdded={newlyAdded}
            beakerContents={beakerContents}
            onAddToBeaker={(f) => {
              addToBeaker(f);
              if (window.innerWidth < 1024) setMobileTab('stage');
            }}
            onDragStartFormula={() => setIsDragOver(false)}
            onDragEndFormula={() => setIsDragOver(false)}
            onOpenLibrary={() => {
              setDrawerTab('elements');
              setDrawerOpen(true);
            }}
          />
        </div>

        {/* Center: Interactive Crystal Beaker Stage (NO backdrop-filter on live canvas!) */}
        <section
          aria-label="烧杯反应区"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative min-h-0 flex-col overflow-hidden rounded-[28px] border transition-colors ${
            isDragOver
              ? 'border-[#0c6fd6]/65 bg-[#dcecfb]/45'
              : 'border-white/80 bg-white/30'
          } shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_40px_-24px_rgba(24,48,79,0.28)] ${
            mobileTab === 'stage' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Floating discovery toast (top center, pointer-events-none) */}
          {toastMsg && (
            <div
              role="status"
              className="animate-badge-pop pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 whitespace-nowrap rounded-2xl border border-white/90 bg-white/92 px-4 py-1.5 text-[12px] font-medium text-[#142131] shadow-[0_8px_22px_-10px_rgba(20,33,49,0.28)]"
            >
              {toastMsg}
            </div>
          )}

          {/* Live Canvas2D Beaker */}
          <div className="relative min-h-[280px] flex-1">
            <BeakerCanvas
              contents={beakerContents}
              heating={heating}
              temperatureC={temperatureC}
              powerOn={powerOn}
              voltage={voltage}
              activeReaction={lastReaction}
              reactionProgress={reactionProgress}
              isReacting={isReacting}
              isDragOver={isDragOver}
              dropPulse={dropPulse}
            />

            {/* Minimal empty-state drag prompt */}
            {beakerContents.length === 0 && !isReacting && (
              <div className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-[13px] font-medium text-[#5c7187]">
                拖拽或点击左侧化学式投入烧杯
              </div>
            )}

            {/* Quick drop overlay when dragging */}
            {isDragOver && (
              <div className="pointer-events-none absolute inset-0 flex items-start justify-center pt-5">
                <span className="rounded-2xl bg-[#0c6fd6] px-4 py-1.5 text-[12px] font-semibold text-white shadow-md">
                  松开以投入烧杯
                </span>
              </div>
            )}
          </div>

          {/* Bottom Beaker Contents & Primary Reaction Control Dock */}
          <div className="shrink-0 border-t border-white/75 bg-white/62 px-4 py-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              {/* Current substances inside beaker */}
              <div className="flex min-h-[38px] flex-1 flex-wrap items-center gap-1.5">
                {beakerContents.length === 0 ? (
                  <span className="text-[12px] text-[#6c7f94]">当前烧杯为空</span>
                ) : (
                  beakerContents.map((formula) => {
                    const sp = getSpecies(formula);
                    return (
                      <button
                        key={formula}
                        type="button"
                        onClick={() => removeFromBeaker(formula)}
                        aria-label={`从烧杯移除 ${sp?.nameZh ?? formula}`}
                        className="liquid-chip-btn inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[13px] font-semibold text-[#142131]"
                      >
                        <FormulaText formula={formula} />
                        <span className="text-[11px] font-normal text-[#7c90a5]">×</span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Action buttons */}
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={clearBeaker}
                  disabled={beakerContents.length === 0 && !output}
                  aria-label="清空烧杯"
                  className="liquid-chip-btn flex h-10 w-10 items-center justify-center rounded-xl text-[#485b70] disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={triggerReaction}
                  disabled={beakerContents.length === 0 || isReacting}
                  className="liquid-primary-btn h-10 whitespace-nowrap rounded-xl px-6 text-[13px] font-semibold text-white"
                >
                  {isReacting ? '反应进行中…' : '开始反应'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Auxiliary Equipment + Equation / Enthalpy / Rate Panel */}
        <div className={`min-h-0 ${mobileTab === 'info' ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'}`}>
          <ReactionPanel
            heating={heating}
            onToggleHeating={() => setHeating((h) => !h)}
            temperatureC={temperatureC}
            powerOn={powerOn}
            onTogglePower={() => setPowerOn((p) => !p)}
            voltage={voltage}
            onChangeVoltage={setVoltage}
            output={output}
            lastReaction={lastReaction}
            isReacting={isReacting}
            reactionProgress={reactionProgress}
            onOpenHistory={() => {
              setDrawerTab('history');
              setDrawerOpen(true);
            }}
            historyCount={history.length}
          />
        </div>
      </main>

      {/* 32-Element Library & Reaction Notebook Drawer */}
      <PeriodicDrawer
        open={drawerOpen}
        initialTab={drawerTab}
        discovered={discovered}
        history={history}
        onClose={() => setDrawerOpen(false)}
        onUnlockAndAdd={unlockAndAdd}
      />
    </div>
  );
}
