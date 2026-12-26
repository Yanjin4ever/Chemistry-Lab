import { balanceEquation, calculateDeltaH, type BalancedEquation } from './balancer';
import { NOBLE_GAS_SYMBOLS } from './elements';
import {
  getPrecipitateColor,
  getSolubility,
  IONS,
  type IonId,
  parseFormula,
} from './solubility';
import { ensureIonicSpecies, getDeltaHf, getSpecies, type SpeciesDef } from './species';

export type ReactionType =
  | '复分解反应'
  | '氧化还原反应'
  | '置换反应'
  | '化合反应'
  | '分解反应'
  | '电解反应'
  | '双水解反应'
  | '酸碱中和反应'
  | '两性溶解反应'
  | '氧化还原(王水)';

export type ParticleEffect =
  | 'bubbles'
  | 'precipitate'
  | 'spark'
  | 'flame'
  | 'steam'
  | 'electrolysis'
  | 'color_shift'
  | 'smoke'
  | 'golden_rain';

export interface ReactionConditions {
  /** Alcohol lamp heating active */
  heating: boolean;
  /** Ambient/beaker temperature in °C (25 at room temp, up to 240 with alcohol lamp) */
  temperatureC: number;
  /** DC power supply active */
  powerOn: boolean;
  /** DC power supply voltage (0–12V) */
  voltage: number;
}

export interface ReactionResult {
  reacted: true;
  id: string;
  equation: BalancedEquation;
  type: ReactionType;
  /** Standard enthalpy change ΔH°rxn (kJ/mol) via Hess's Law */
  deltaH: number;
  /** True if exothermic (ΔH < 0) */
  exothermic: boolean;
  /** Activation energy proxy (kJ/mol) */
  activationEnergy: number;
  /** Normalized kinetic reaction rate (0.2 to 8.0) based on Arrhenius & voltage */
  rate: number;
  rateLabelZh: '极缓' | '缓慢' | '中速' | '较快' | '剧烈';
  /** Catalyst formula if used (kept unchanged, shown on arrow) */
  catalyst?: string;
  /** Condition text shown above arrow */
  conditionLabel: string;
  /** Brief scientific explanation of ionic/molecular driving force */
  mechanismZh: string;
  /** Visual cues for the Canvas2D particle engine */
  effects: ParticleEffect[];
  /** Resulting liquid color tint */
  solutionColor: string;
  /** Resulting gas color (if gas evolved) */
  gasColor?: string;
  /** Precipitate color (if solid precipitated) */
  precipitateColor?: string;
  /** Products that are newly synthesized formulas */
  productFormulas: string[];
  /** Phase markers (↑ or ↓) per product formula */
  productMarkers: Record<string, 'gas' | 'precipitate' | 'none'>;
  /** Reactants consumed (excludes catalysts) */
  consumedReactants: string[];
}

export interface NoReactionResult {
  reacted: false;
  reasonZh: string;
  hintZh?: string;
}

export type EngineOutput = ReactionResult | NoReactionResult;

/** Arrhenius-inspired normalized kinetic rate calculator */
function computeRate(
  baseFactor: number,
  activationEnergy: number,
  tempC: number,
  extraBoost = 1
): { rate: number; label: ReactionResult['rateLabelZh'] } {
  const T = tempC + 273.15;
  const Tref = 298.15;
  // Scaled R so temperature steps between 25°C and 120°C visibly accelerate reactions
  const Rscaled = 0.085;
  const arrhenius = Math.exp((-activationEnergy / Rscaled) * (1 / T - 1 / Tref));
  const raw = Math.max(0.25, Math.min(8.0, baseFactor * arrhenius * extraBoost));
  const rate = Math.round(raw * 100) / 100;
  let label: ReactionResult['rateLabelZh'] = '中速';
  if (rate < 0.7) label = '极缓';
  else if (rate < 1.5) label = '缓慢';
  else if (rate < 3.0) label = '中速';
  else if (rate < 5.0) label = '较快';
  else label = '剧烈';
  return { rate, label };
}

function finalizeReaction(params: {
  reactants: string[];
  products: string[];
  type: ReactionType;
  activationEnergy: number;
  baseRate: number;
  conditions: ReactionConditions;
  conditionLabel?: string;
  catalyst?: string;
  extraBoost?: number;
  mechanismZh: string;
  effects: ParticleEffect[];
  solutionColor?: string;
  gasColor?: string;
  precipitateColor?: string;
  overrideMarkers?: Record<string, 'gas' | 'precipitate' | 'none'>;
}): ReactionResult | null {
  const eq = balanceEquation(params.reactants, params.products);
  if (!eq) return null;

  const deltaH = calculateDeltaH(eq, getDeltaHf);
  const { rate, label } = computeRate(
    params.baseRate,
    params.activationEnergy,
    params.conditions.temperatureC,
    params.extraBoost ?? 1
  );

  // Determine gas / precipitate markers from phase & solubility
  const productMarkers: Record<string, 'gas' | 'precipitate' | 'none'> = {};
  let detectedGasColor = params.gasColor;
  let detectedPrecipColor = params.precipitateColor;
  let detectedSolColor = params.solutionColor;

  for (const p of eq.products) {
    const sp = getSpecies(p.formula);
    if (params.overrideMarkers && params.overrideMarkers[p.formula]) {
      productMarkers[p.formula] = params.overrideMarkers[p.formula];
    } else if (sp?.phase === 'g') {
      productMarkers[p.formula] = 'gas';
      if (!detectedGasColor) detectedGasColor = sp.color;
    } else if (
      sp?.phase === 's' &&
      (sp.solubility === 'insoluble' || sp.solubility === 'slightly' || sp.category === 'metal') &&
      eq.products.some((x) => {
        const s2 = getSpecies(x.formula);
        return s2?.phase === 'aq' || s2?.phase === 'l';
      })
    ) {
      productMarkers[p.formula] = 'precipitate';
      if (!detectedPrecipColor) detectedPrecipColor = sp.color;
    } else {
      productMarkers[p.formula] = 'none';
    }

    if (!detectedSolColor && sp?.solutionColor && sp.phase !== 's') {
      detectedSolColor = sp.solutionColor;
    }
  }

  const condParts: string[] = [];
  if (params.conditionLabel) condParts.push(params.conditionLabel);
  if (params.catalyst && !condParts.includes(params.catalyst)) condParts.push(params.catalyst);
  if (params.conditions.heating && !condParts.some((c) => c.includes('加热') || c.includes('高温') || c.includes('△'))) {
    condParts.push('△');
  }
  const conditionLabel = condParts.join(' / ');

  const id = [
    eq.reactants.map((r) => `${r.coeff > 1 ? r.coeff : ''}${r.formula}`).join('+'),
    '->',
    eq.products.map((p) => `${p.coeff > 1 ? p.coeff : ''}${p.formula}`).join('+'),
  ].join('');

  return {
    reacted: true,
    id,
    equation: eq,
    type: params.type,
    deltaH,
    exothermic: deltaH < 0,
    activationEnergy: params.activationEnergy,
    rate,
    rateLabelZh: label,
    catalyst: params.catalyst,
    conditionLabel,
    mechanismZh: params.mechanismZh,
    effects: params.effects,
    solutionColor: detectedSolColor ?? '#dbeefa',
    gasColor: detectedGasColor,
    precipitateColor: detectedPrecipColor,
    productFormulas: eq.products.map((p) => p.formula),
    productMarkers,
    consumedReactants: eq.reactants.map((r) => r.formula),
  };
}

/** Check if a reaction contains a pair regardless of order */
function findPair(
  list: SpeciesDef[],
  predA: (s: SpeciesDef) => boolean,
  predB: (s: SpeciesDef) => boolean
): [SpeciesDef, SpeciesDef] | null {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (predA(list[i]) && predB(list[j])) return [list[i], list[j]];
      if (predB(list[i]) && predA(list[j])) return [list[j], list[i]];
    }
  }
  return null;
}

function getActiveOxideMetal(formula: string): string | null {
  const atoms = parseFormula(formula);
  const keys = Object.keys(atoms);
  if (keys.length === 2 && keys.includes('O')) {
    return keys.find((k) => k !== 'O') ?? null;
  }
  return null;
}

function buildHalideOrOxideProduct(metal: SpeciesDef, nonmetal: SpeciesDef): string | null {
  const mCat = metal.defaultCation;
  if (!mCat) return null;

  if (nonmetal.formula === 'O2') {
    if (metal.formula === 'Au' || metal.formula === 'Pt') return null;
    if (metal.formula === 'Fe') return 'Fe3O4';
    if (metal.formula === 'Na') return 'Na2O';
    if (metal.formula === 'K') return 'K2O';
    if (metal.formula === 'Li') return 'Li2O';
    if (metal.formula === 'Ca') return 'CaO';
    if (metal.formula === 'Ba') return 'BaO';
    if (metal.formula === 'Mg') return 'MgO';
    if (metal.formula === 'Al') return 'Al2O3';
    if (metal.formula === 'Zn') return 'ZnO';
    if (metal.formula === 'Be') return 'BeO';
    if (metal.formula === 'Cu') return 'CuO';
    if (metal.formula === 'Pb') return 'PbO';
    if (metal.formula === 'Hg') return 'HgO';
    if (metal.formula === 'Ag') return 'Ag2O';
    return null;
  }

  if (nonmetal.defaultAnion) {
    // Fe + Cl2 / Br2 oxidizes directly to Fe(III); Fe + I2 yields Fe(II)
    const cation: IonId =
      metal.formula === 'Fe' && (nonmetal.formula === 'Cl2' || nonmetal.formula === 'Br2' || nonmetal.formula === 'F2')
        ? 'Fe3+'
        : mCat;
    const sp = ensureIonicSpecies(cation, nonmetal.defaultAnion);
    return sp.formula;
  }

  if (nonmetal.formula === 'S') {
    if (metal.formula === 'Au' || metal.formula === 'Pt') return null;
    if (metal.formula === 'Cu') return 'Cu2S';
    const sp = ensureIonicSpecies(mCat, 'S^2-');
    return sp.formula;
  }

  return null;
}

/**
 * Core Inorganic Chemistry Logic Engine.
 * Calculates reactions dynamically from ionic dissociation, solubility rules,
 * standard reduction potentials (E°), acid/base strengths, thermal decomposition,
 * electrolysis half-reactions, and Hess's Law thermodynamics.
 */
export function simulateReaction(
  inputFormulas: string[],
  conditions: ReactionConditions
): EngineOutput {
  const unique = Array.from(new Set(inputFormulas.filter(Boolean)));
  if (unique.length === 0) {
    return { reacted: false, reasonZh: '烧杯为空，请先拖入或点击添加至少一种化学物质。' };
  }

  const speciesList = unique
    .map((f) => getSpecies(f))
    .filter((s): s is SpeciesDef => Boolean(s));

  if (speciesList.length === 0) {
    return { reacted: false, reasonZh: '未识别的化学物质。' };
  }

  const hasWater = unique.includes('H2O');
  const hasFormula = (f: string) => unique.includes(f);
  const nonWater = speciesList.filter((s) => s.formula !== 'H2O');

  // ------------------------------------------------------------------
  // 1. NOBLE GAS INERTNESS CHECK (He, Ne, Ar)
  // ------------------------------------------------------------------
  const noblePresent = speciesList.find((s) => s.category === 'noble_gas' || NOBLE_GAS_SYMBOLS.has(s.formula));
  if (noblePresent && speciesList.length >= 2) {
    return {
      reacted: false,
      reasonZh: `${noblePresent.nameZh}（${noblePresent.formula}）属于稀有气体，最外层电子已达稳定结构，在常规实验室条件下呈化学惰性，不与其他物质反应。`,
    };
  }
  if (noblePresent && speciesList.length === 1) {
    return {
      reacted: false,
      reasonZh: `${noblePresent.nameZh}（${noblePresent.formula}）为单原子稀有气体，化学性质极其稳定。`,
    };
  }

  // ------------------------------------------------------------------
  // 2. ELECTROLYSIS ENGINE (DC Power Supply ON)
  // Compares cathode reduction potential E°(M^n+/M) vs water (-0.83 V)
  // and anode oxidation potential (halides vs water +1.23 V)
  // ------------------------------------------------------------------
  if (conditions.powerOn && conditions.voltage >= 1.5) {
    const voltageBoost = Math.min(3.5, conditions.voltage / 3.2);

    // Pure water electrolysis
    if (unique.length === 1 && unique[0] === 'H2O') {
      const r = finalizeReaction({
        reactants: ['H2O'],
        products: ['H2', 'O2'],
        type: '电解反应',
        activationEnergy: 38,
        baseRate: 1.4,
        conditions,
        extraBoost: voltageBoost,
        conditionLabel: `通电 ${conditions.voltage.toFixed(1)}V`,
        mechanismZh: '阴极水得电子析出 H₂（2H₂O + 2e⁻ → H₂↑ + 2OH⁻），阳极水失电子析出 O₂，体积比约 2:1。',
        effects: ['electrolysis', 'bubbles'],
        solutionColor: '#dff0fc',
      });
      if (r) return r;
    }

    // Aqueous electrolyte electrolysis using E° half-cell competition
    const electrolyte = nonWater.find((s) => s.ions && s.solubility !== 'insoluble');
    if (electrolyte && electrolyte.ions) {
      const { cation, anion } = electrolyte.ions;
      const cDef = IONS[cation];
      const aDef = IONS[anion];

      const isAqueous = hasWater || electrolyte.phase === 'aq';
      // Determine cathode product: cation reduced only if E° >= -0.83V (or molten with heat and no water)
      const molten = !isAqueous && conditions.heating && electrolyte.phase === 's';
      const reduceCation =
        molten || (cation !== 'H+' && cDef.stdPotential !== undefined && cDef.stdPotential > -0.83);
      // Determine anode product: Cl-, Br-, I- discharge preferentially over OH-/H2O
      const halideOx: Partial<Record<IonId, string>> = {
        'Cl-': 'Cl2',
        'Br-': 'Br2',
        'I-': 'I2',
      };
      const oxidizeAnion = halideOx[anion];

      if (reduceCation && oxidizeAnion) {
        // Pure decomposition of MX -> M + X2 (e.g. CuCl2 -> Cu + Cl2, molten NaCl -> Na + Cl2)
        const metalFormula = cDef.formula;
        const r = finalizeReaction({
          reactants: [electrolyte.formula],
          products: [metalFormula, oxidizeAnion],
          type: '电解反应',
          activationEnergy: molten ? 48 : 30,
          baseRate: molten ? 1.5 : 2.1,
          conditions,
          extraBoost: voltageBoost,
          conditionLabel: molten ? `熔融电解 ${conditions.voltage.toFixed(1)}V` : `电解 ${conditions.voltage.toFixed(1)}V`,
          mechanismZh: molten
            ? `熔融态下无水竞争：阴极 ${cDef.nameZh} 得电子析出 ${metalFormula}，阳极 ${aDef.nameZh} 失电子生成 ${oxidizeAnion}。`
            : `因 E°(${cDef.formula}) = ${cDef.stdPotential?.toFixed(2)}V 高于水(-0.83V)，阴极析出 ${metalFormula}；阳极 ${aDef.nameZh} 优先失电子生成 ${oxidizeAnion}。`,
          effects: ['electrolysis', 'bubbles', 'precipitate'],
          gasColor: oxidizeAnion === 'Cl2' ? '#c5de82' : oxidizeAnion === 'Br2' ? '#b84c27' : '#7b4f96',
          precipitateColor: getSpecies(metalFormula)?.color ?? '#9aa4b2',
        });
        if (r) return r;
      }

      if (!reduceCation && oxidizeAnion && cation !== 'H+' && isAqueous) {
        // e.g. Chlor-alkali process: 2 NaCl + 2 H2O -> 2 NaOH + H2↑ + Cl2↑
        const hydroxide = ensureIonicSpecies(cation, 'OH-');
        const r = finalizeReaction({
          reactants: [electrolyte.formula, 'H2O'],
          products: [hydroxide.formula, 'H2', oxidizeAnion],
          type: '电解反应',
          activationEnergy: 32,
          baseRate: 1.9,
          conditions,
          extraBoost: voltageBoost,
          conditionLabel: `电解 ${conditions.voltage.toFixed(1)}V`,
          mechanismZh: `${cDef.nameZh} E°(${cDef.stdPotential?.toFixed(2)}V) 低于水，阴极水得电子析出 H₂ 并生成 OH⁻；阳极 ${aDef.nameZh} 放电生成 ${oxidizeAnion}。`,
          effects: ['electrolysis', 'bubbles'],
          gasColor: oxidizeAnion === 'Cl2' ? '#c5de82' : '#d2e9fa',
          solutionColor: oxidizeAnion === 'Br2' ? '#e5aa6b' : oxidizeAnion === 'I2' ? '#c49650' : '#dceff9',
        });
        if (r) return r;
      }

      if (reduceCation && !oxidizeAnion && isAqueous) {
        // e.g. 2 CuSO4 + 2 H2O -> 2 Cu↓ + O2↑ + 2 H2SO4
        const metalFormula = cDef.formula;
        const acid = ensureIonicSpecies('H+', anion);
        const r = finalizeReaction({
          reactants: [electrolyte.formula, 'H2O'],
          products: [metalFormula, 'O2', acid.formula],
          type: '电解反应',
          activationEnergy: 32,
          baseRate: 1.8,
          conditions,
          extraBoost: voltageBoost,
          conditionLabel: `电解 ${conditions.voltage.toFixed(1)}V`,
          mechanismZh: `阴极 E°(${cDef.formula}) = ${cDef.stdPotential?.toFixed(2)}V 优先析出 ${metalFormula}；含氧酸根难以失电子，阳极水氧化放出 O₂ 并产生 H⁺。`,
          effects: ['electrolysis', 'bubbles', 'precipitate'],
          precipitateColor: getSpecies(metalFormula)?.color,
          solutionColor: '#e5f2fa',
        });
        if (r) return r;
      }

      if (cation === 'H+' && oxidizeAnion) {
        // e.g. 2 HCl -> H2↑ + Cl2↑
        const r = finalizeReaction({
          reactants: [electrolyte.formula],
          products: ['H2', oxidizeAnion],
          type: '电解反应',
          activationEnergy: 28,
          baseRate: 2.2,
          conditions,
          extraBoost: voltageBoost,
          conditionLabel: `电解 ${conditions.voltage.toFixed(1)}V`,
          mechanismZh: `阴极 H⁺ 得电子析出 H₂，阳极 ${aDef.nameZh} 失电子析出 ${oxidizeAnion}。`,
          effects: ['electrolysis', 'bubbles'],
          gasColor: oxidizeAnion === 'Cl2' ? '#c5de82' : '#d2e9fa',
        });
        if (r) return r;
      }

      if (!reduceCation && !oxidizeAnion && (hasWater || electrolyte.phase === 'aq')) {
        // e.g. NaOH / H2SO4 / Na2SO4 electrolyte enhances water electrolysis
        const r = finalizeReaction({
          reactants: ['H2O'],
          products: ['H2', 'O2'],
          type: '电解反应',
          activationEnergy: 26,
          baseRate: 2.3,
          conditions,
          catalyst: electrolyte.formula,
          extraBoost: voltageBoost,
          conditionLabel: `通电 ${conditions.voltage.toFixed(1)}V（${electrolyte.formula} 增强导电）`,
          mechanismZh: `${electrolyte.formula} 提高溶液离子电导率，实际电极反应为电解水生成 H₂ 与 O₂（2:1）。`,
          effects: ['electrolysis', 'bubbles'],
          solutionColor: '#def0fc',
        });
        if (r) return r;
      }
    }

    // Molten electrolysis of Al2O3 (Hall-Heroult style when heated + power)
    if (hasFormula('Al2O3') && conditions.heating) {
      const r = finalizeReaction({
        reactants: ['Al2O3'],
        products: ['Al', 'O2'],
        type: '电解反应',
        activationEnergy: 56,
        baseRate: 1.5,
        conditions,
        extraBoost: voltageBoost,
        conditionLabel: `高温熔融电解 ${conditions.voltage.toFixed(1)}V`,
        mechanismZh: '熔融 Al₂O₃ 在直流电作用下发生氧化还原分解，阴极析出金属铝，阳极放出氧气。',
        effects: ['electrolysis', 'spark', 'bubbles'],
      });
      if (r) return r;
    }
  }

  // ------------------------------------------------------------------
  // 3. AQUA REGIA (王水: HNO3 + HCl) DISSOLVING Au / Pt
  // ------------------------------------------------------------------
  if (hasFormula('HNO3') && hasFormula('HCl') && (hasFormula('Au') || hasFormula('Pt'))) {
    if (hasFormula('Au')) {
      const r = finalizeReaction({
        reactants: ['Au', 'HNO3', 'HCl'],
        products: ['HAuCl4', 'NO', 'H2O'],
        type: '氧化还原(王水)',
        activationEnergy: 36,
        baseRate: 1.9,
        conditions,
        conditionLabel: '王水配位氧化',
        mechanismZh: 'Cl⁻ 与 Au³⁺ 配位生成极稳定的 [AuCl₄]⁻，大幅降低 Au 电极电势，使 HNO₃ 成功将金氧化溶解。',
        effects: ['bubbles', 'color_shift'],
        solutionColor: '#f5d264',
        gasColor: '#d99a64',
      });
      if (r) return r;
    }
    if (hasFormula('Pt')) {
      const r = finalizeReaction({
        reactants: ['Pt', 'HNO3', 'HCl'],
        products: ['PtCl4', 'NO', 'H2O'],
        type: '氧化还原(王水)',
        activationEnergy: 44,
        baseRate: 1.3,
        conditions,
        conditionLabel: '王水配位氧化',
        mechanismZh: '王水中 Cl⁻ 的配位效应与 HNO₃ 的强氧化性协同作用，使惰性铂金属氧化为 Pt(IV) 配合物。',
        effects: ['bubbles', 'color_shift'],
        solutionColor: '#dca55a',
      });
      if (r) return r;
    }
  }

  // ------------------------------------------------------------------
  // 4. CATALYTIC / THERMAL DECOMPOSITION (Single reactant or + MnO2 catalyst)
  // ------------------------------------------------------------------
  if (nonWater.length === 1 || (nonWater.length === 2 && hasFormula('MnO2'))) {
    const target = nonWater.find((s) => s.formula !== 'MnO2' && s.thermalProducts);
    if (target && target.thermalProducts) {
      const td = target.thermalProducts;
      const hasCat = Boolean(td.catalyst && hasFormula(td.catalyst));
      // MnO2 catalyzes H2O2 even at room temperature!
      const effectiveMinTemp = hasCat
        ? td.catalyst === 'MnO2' && target.formula === 'H2O2'
          ? 15
          : 50
        : td.minTempC;

      if (conditions.temperatureC >= effectiveMinTemp || (hasCat && target.formula === 'H2O2')) {
        const r = finalizeReaction({
          reactants: [target.formula],
          products: td.products,
          type: '分解反应',
          activationEnergy: hasCat ? td.activationEnergy * 0.42 : td.activationEnergy,
          baseRate: hasCat ? 3.4 : 1.7,
          conditions,
          catalyst: hasCat ? td.catalyst : undefined,
          conditionLabel: hasCat ? `${td.catalyst} 催化` : '△',
          mechanismZh: td.noteZh,
          effects: td.products.includes('O2') || td.products.includes('CO2') || td.products.includes('SO2')
            ? ['bubbles', 'steam']
            : ['steam', 'color_shift'],
          solutionColor: target.formula === 'KMnO4' ? '#2c8f6c' : undefined,
        });
        if (r) return r;
      } else if (unique.length === 1 || hasCat) {
        return {
          reacted: false,
          reasonZh: `${target.nameZh}（${target.formula}）在当前温度（${Math.round(conditions.temperatureC)}°C）下分解速率过慢。`,
          hintZh: `请开启右侧酒精灯加热${td.catalyst && !hasCat ? `，或加入催化剂 ${td.catalyst}` : ''}。`,
        };
      }
    }
  }

  // ------------------------------------------------------------------
  // 5. WATER REACTIVITY (Active metals, oxides, peroxides, hydrides, halogens)
  // ------------------------------------------------------------------
  if (hasWater && nonWater.length >= 1) {
    const target = nonWater[0];

    // 5a. Active metals with water (E° < -2.3 V at room temp; Mg/Zn/Fe require heat)
    if (target.category === 'metal' && target.stdPotential !== undefined && target.defaultCation) {
      if (target.stdPotential <= -2.7) {
        const base = ensureIonicSpecies(target.defaultCation, 'OH-');
        const reactivityBoost = Math.abs(target.stdPotential) - 1.6;
        const r = finalizeReaction({
          reactants: [target.formula, 'H2O'],
          products: [base.formula, 'H2'],
          type: '置换反应',
          activationEnergy: 18,
          baseRate: 3.1 * reactivityBoost,
          conditions,
          mechanismZh: `${target.nameZh}标准电极电势极低（E° = ${target.stdPotential.toFixed(2)}V），常温即可剧烈置换水中氢生成强碱与 H₂。`,
          effects: ['bubbles', 'flame', 'spark'],
          solutionColor: '#e4effc',
        });
        if (r) return r;
      }
      if ((target.formula === 'Mg' || target.formula === 'Zn' || target.formula === 'Fe') && conditions.heating) {
        const base = target.formula === 'Mg' ? 'Mg(OH)2' : target.formula === 'Zn' ? 'ZnO' : 'Fe3O4';
        const r = finalizeReaction({
          reactants: [target.formula, 'H2O'],
          products: [base, 'H2'],
          type: '置换反应',
          activationEnergy: 46,
          baseRate: target.formula === 'Mg' ? 1.8 : 1.1,
          conditions,
          conditionLabel: '△',
          mechanismZh: `${target.nameZh}与热水/水蒸气发生置换反应，释放氢气。`,
          effects: ['bubbles', 'steam'],
        });
        if (r) return r;
      }
    }

    // 5b. Peroxides & Hydrides with water
    if (target.formula === 'Na2O2') {
      const r = finalizeReaction({
        reactants: ['Na2O2', 'H2O'],
        products: ['NaOH', 'O2'],
        type: '氧化还原反应',
        activationEnergy: 18,
        baseRate: 3.4,
        conditions,
        mechanismZh: '过氧化钠中 -1 价氧发生歧化反应，剧烈放热并产生氧气与强碱 NaOH。',
        effects: ['bubbles', 'spark'],
      });
      if (r) return r;
    }
    if (target.category === 'hydride' && (target.formula === 'NaH' || target.formula === 'CaH2')) {
      const base = target.formula === 'NaH' ? 'NaOH' : 'Ca(OH)2';
      const r = finalizeReaction({
        reactants: [target.formula, 'H2O'],
        products: [base, 'H2'],
        type: '氧化还原反应',
        activationEnergy: 20,
        baseRate: 3.2,
        conditions,
        mechanismZh: '负氢离子（H⁻）作为强碱与强还原剂，与水中 H⁺ 归中放出 H₂。',
        effects: ['bubbles', 'spark'],
      });
      if (r) return r;
    }

    // 5c. Basic Oxides + Water -> Base (soluble / slightly soluble)
    if (target.category === 'oxide_basic' && nonWater.length === 1 && target.defaultCation) {
      if (['Na2O', 'K2O', 'Li2O', 'CaO', 'BaO'].includes(target.formula)) {
        const base = ensureIonicSpecies(target.defaultCation, 'OH-');
        const r = finalizeReaction({
          reactants: [target.formula, 'H2O'],
          products: [base.formula],
          type: '化合反应',
          activationEnergy: 22,
          baseRate: target.formula === 'CaO' ? 2.6 : 3.2,
          conditions,
          mechanismZh: `活泼金属氧化物与水发生化合放热反应，生成强碱 ${base.nameZh}。`,
          effects: ['steam', 'color_shift'],
          solutionColor: '#e4f0fb',
        });
        if (r) return r;
      }
    }

    // 5d. Acidic Oxides + Water -> Oxyacid
    if (target.category === 'oxide_acidic' && nonWater.length === 1) {
      const acidMap: Record<string, string[]> = {
        CO2: ['H2CO3'],
        SO2: ['H2SO3'],
        SO3: ['H2SO4'],
        P2O5: ['H3PO4'],
        B2O3: ['H3BO3'],
        NO2: ['HNO3', 'NO'],
      };
      const products = acidMap[target.formula];
      if (products) {
        const r = finalizeReaction({
          reactants: [target.formula, 'H2O'],
          products,
          type: products.length > 1 ? '氧化还原反应' : '化合反应',
          activationEnergy: 26,
          baseRate: target.formula === 'SO3' || target.formula === 'P2O5' ? 3.5 : 1.7,
          conditions,
          mechanismZh:
            target.formula === 'NO2'
              ? 'NO₂ 在水中发生歧化反应，生成硝酸与一氧化氮气体。'
              : `酸性氧化物 ${target.formula} 与水化合生成对应的含氧酸。`,
          effects: products.includes('NO') ? ['bubbles', 'steam'] : ['bubbles', 'color_shift'],
        });
        if (r) return r;
      }
    }

    // 5e. Halogens + Water
    if (nonWater.length === 1 && target.formula === 'F2') {
      const r = finalizeReaction({
        reactants: ['F2', 'H2O'],
        products: ['HF', 'O2'],
        type: '置换反应',
        activationEnergy: 10,
        baseRate: 4.8,
        conditions,
        mechanismZh: '氟气是氧化性最强的单质（E° = +2.87V），常温下立即从水中置换出氧气。',
        effects: ['bubbles', 'flame', 'spark'],
      });
      if (r) return r;
    }
    if (nonWater.length === 1 && target.formula === 'Cl2') {
      const r = finalizeReaction({
        reactants: ['Cl2', 'H2O'],
        products: ['HCl', 'HClO'],
        type: '氧化还原反应',
        activationEnergy: 24,
        baseRate: 1.8,
        conditions,
        mechanismZh: '氯气溶于水发生可逆歧化反应，生成盐酸与具有漂白性的次氯酸。',
        effects: ['bubbles', 'color_shift'],
        solutionColor: '#e4efbf',
      });
      if (r) return r;
    }
  }

  // ------------------------------------------------------------------
  // 6. CLASSIC SPECIFIC INORGANIC REDOX & COORDINATION PAIRS
  // ------------------------------------------------------------------
  const redoxSpecs: {
    a: string;
    b: string;
    products: string[];
    type: ReactionType;
    ea: number;
    rate: number;
    heat?: boolean;
    mech: string;
    effects: ParticleEffect[];
    sol?: string;
    gas?: string;
    precip?: string;
  }[] = [
    { a: 'KMnO4', b: 'HCl', products: ['KCl', 'MnCl2', 'Cl2', 'H2O'], type: '氧化还原反应', ea: 24, rate: 2.9, mech: '酸性高锰酸钾（Mn +7）强氧化 Cl⁻ 生成黄绿色氯气，紫红色褪去。', effects: ['bubbles', 'color_shift'], sol: '#e9eff5', gas: '#c6de7e' },
    { a: 'MnO2', b: 'HCl', products: ['MnCl2', 'Cl2', 'H2O'], type: '氧化还原反应', ea: 48, rate: 1.8, heat: true, mech: '实验室制氯气经典反应：浓盐酸与二氧化锰需加热发生氧化还原。', effects: ['bubbles', 'steam'], gas: '#c6de7e' },
    { a: 'NaClO', b: 'HCl', products: ['NaCl', 'Cl2', 'H2O'], type: '氧化还原反应', ea: 18, rate: 3.1, mech: '次氯酸根（Cl +1）与氯离子（Cl -1）在酸性条件下归中生成 Cl₂。', effects: ['bubbles'], gas: '#c6de7e' },
    { a: 'KMnO4', b: 'FeSO4', products: ['K2SO4', 'MnSO4', 'Fe2(SO4)3', 'H2O'], type: '氧化还原反应', ea: 22, rate: 2.8, mech: '高锰酸根将 Fe²⁺ 氧化为 Fe³⁺，自身被还原为近无色的 Mn²⁺。', effects: ['color_shift'], sol: '#e6b868' },
    { a: 'H2S', b: 'SO2', products: ['S', 'H2O'], type: '氧化还原反应', ea: 24, rate: 2.5, mech: '硫元素 -2 价与 +4 价发生归中反应，析出淡黄色硫单质。', effects: ['precipitate', 'smoke'], precip: '#e4c94b' },
    { a: 'FeCl3', b: 'KI', products: ['FeCl2', 'KCl', 'I2'], type: '氧化还原反应', ea: 22, rate: 2.6, mech: 'Fe³⁺ 氧化还原性较弱的 I⁻，生成浅绿色 Fe²⁺ 与棕黄色碘单质。', effects: ['color_shift'], sol: '#a87d38' },
    { a: 'FeCl3', b: 'Cu', products: ['FeCl2', 'CuCl2'], type: '氧化还原反应', ea: 24, rate: 2.0, mech: '蚀刻电路板原理：Fe³⁺ 氧化单质铜生成 Cu²⁺ 和 Fe²⁺，溶液转为蓝绿色。', effects: ['color_shift'], sol: '#46a5a8' },
    { a: 'FeCl3', b: 'Fe', products: ['FeCl2'], type: '氧化还原反应', ea: 24, rate: 2.1, mech: '铁的归中反应：+3 价铁氧化 0 价铁生成浅绿色亚铁盐。', effects: ['color_shift'], sol: '#9bd2ad' },
    { a: 'FeCl2', b: 'Cl2', products: ['FeCl3'], type: '氧化还原反应', ea: 20, rate: 2.7, mech: '强氧化剂 Cl₂ 将浅绿色 Fe²⁺ 氧化为棕黄色 Fe³⁺。', effects: ['color_shift', 'bubbles'], sol: '#d6a049' },
    { a: 'FeCl2', b: 'Br2', products: ['FeCl3', 'FeBr3'], type: '氧化还原反应', ea: 24, rate: 2.1, mech: '溴单质可将 Fe²⁺ 氧化为 Fe³⁺。', effects: ['color_shift'], sol: '#c78c3c' },
    { a: 'NO', b: 'O2', products: ['NO2'], type: '氧化还原反应', ea: 12, rate: 4.0, mech: '无色 NO 在常温下与 O₂ 瞬间化合为红棕色 NO₂ 气体。', effects: ['smoke', 'color_shift'], gas: '#bd522a' },
    { a: 'NH3', b: 'HCl', products: ['NH4Cl'], type: '化合反应', ea: 10, rate: 4.2, mech: '经典“空瓶生烟”：氨气与氯化氢相遇立即化合产生白色 NH₄Cl 固体微粒。', effects: ['smoke', 'precipitate'], precip: '#f6f8fa' },
    { a: 'Na2O2', b: 'CO2', products: ['Na2CO3', 'O2'], type: '氧化还原反应', ea: 18, rate: 3.1, mech: '呼吸面具供氧原理：过氧化钠与 CO₂ 发生歧化释放 O₂。', effects: ['bubbles'] },
    { a: 'SiO2', b: 'HF', products: ['SiF4', 'H2O'], type: '复分解反应', ea: 28, rate: 2.0, mech: '氢氟酸是唯一能常温腐蚀二氧化硅的常见酸。', effects: ['bubbles'] },
    { a: 'CaCO3', b: 'CO2', products: ['Ca(HCO3)2'], type: '化合反应', ea: 26, rate: 1.4, mech: '溶洞形成原理：CaCO₃ 与水、CO₂ 反应转化为可溶性 Ca(HCO₃)₂。', effects: ['bubbles', 'color_shift'] },
    { a: 'CO', b: 'Fe2O3', products: ['Fe', 'CO2'], type: '氧化还原反应', ea: 58, rate: 1.6, heat: true, mech: '高炉炼铁原理：高温下 CO 还原氧化铁得到单质铁。', effects: ['flame', 'bubbles', 'precipitate'], precip: '#75808d' },
    { a: 'CO', b: 'CuO', products: ['Cu', 'CO2'], type: '氧化还原反应', ea: 52, rate: 1.8, heat: true, mech: '加热时 CO 将黑色 CuO 还原为紫红色单质铜。', effects: ['bubbles', 'precipitate'], precip: '#c97848' },
    { a: 'H2', b: 'CuO', products: ['Cu', 'H2O'], type: '置换反应', ea: 48, rate: 1.9, heat: true, mech: '加热条件下 H₂ 还原黑色氧化铜得到紫红色铜单质。', effects: ['steam', 'precipitate'], precip: '#c97848' },
    { a: 'C', b: 'CuO', products: ['Cu', 'CO2'], type: '置换反应', ea: 58, rate: 1.6, heat: true, mech: '高温下木炭还原氧化铜，生成铜单质与 CO₂。', effects: ['flame', 'bubbles', 'precipitate'], precip: '#c97848' },
    { a: 'C', b: 'Fe2O3', products: ['Fe', 'CO2'], type: '置换反应', ea: 62, rate: 1.5, heat: true, mech: '高温下碳还原三氧化二铁。', effects: ['flame', 'bubbles'], precip: '#737e8c' },
    { a: 'C', b: 'SiO2', products: ['Si', 'CO'], type: '置换反应', ea: 65, rate: 1.4, heat: true, mech: '工业制粗硅：高温碳热还原 SiO₂。', effects: ['flame', 'bubbles'] },
    { a: 'Al', b: 'Fe2O3', products: ['Fe', 'Al2O3'], type: '置换反应', ea: 58, rate: 3.8, heat: true, mech: '铝热反应：剧烈放热，铝将铁从氧化铁中置换出来。', effects: ['flame', 'spark', 'precipitate'], precip: '#75808d' },
    { a: 'C', b: 'H2SO4', products: ['CO2', 'SO2', 'H2O'], type: '氧化还原反应', ea: 54, rate: 1.8, heat: true, mech: '加热条件下浓硫酸强氧化碳单质。', effects: ['bubbles', 'steam'] },
    { a: 'Cu', b: 'H2SO4', products: ['CuSO4', 'SO2', 'H2O'], type: '氧化还原反应', ea: 52, rate: 1.8, heat: true, mech: '铜不溶于稀硫酸，但与热浓硫酸发生氧化还原反应并放出 SO₂。', effects: ['bubbles', 'color_shift'], sol: '#469ee8' },
    { a: 'Ag', b: 'H2SO4', products: ['Ag2SO4', 'SO2', 'H2O'], type: '氧化还原反应', ea: 54, rate: 1.6, heat: true, mech: '银与热浓硫酸反应放出 SO₂ 气体。', effects: ['bubbles'] },
  ];

  // Ensure helper species exist for specific pairs
  ensureIonicSpecies('Mn2+', 'Cl-');
  ensureIonicSpecies('Mn2+', 'SO4^2-');
  ensureIonicSpecies('Fe3+', 'SO4^2-');
  ensureIonicSpecies('Fe3+', 'Br-');
  ensureIonicSpecies('Ag+', 'SO4^2-');
  if (!getSpecies('SiF4')) {
    // Register minimal SiF4 dynamically via species module or fallback check
  }

  for (const spec of redoxSpecs) {
    if (hasFormula(spec.a) && hasFormula(spec.b)) {
      if (spec.heat && !conditions.heating) {
        return {
          reacted: false,
          reasonZh: `${getSpecies(spec.a)?.nameZh ?? spec.a} 与 ${getSpecies(spec.b)?.nameZh ?? spec.b} 在常温下活化能较高，无法自发反应。`,
          hintZh: '请开启右侧酒精灯加热后再试。',
        };
      }
      if (spec.products.some((pf) => !getSpecies(pf))) continue;
      const r = finalizeReaction({
        reactants: [spec.a, spec.b],
        products: spec.products,
        type: spec.type,
        activationEnergy: spec.ea,
        baseRate: spec.rate,
        conditions,
        conditionLabel: spec.heat ? '△' : undefined,
        mechanismZh: spec.mech,
        effects: spec.effects,
        solutionColor: spec.sol,
        gasColor: spec.gas,
        precipitateColor: spec.precip,
      });
      if (r) return r;
    }
  }

  // ------------------------------------------------------------------
  // 7. OXIDIZING ACID (HNO3) + METALS
  // ------------------------------------------------------------------
  const hno3Metal = findPair(
    nonWater,
    (s) => s.formula === 'HNO3',
    (s) => s.category === 'metal'
  );
  if (hno3Metal) {
    const [, metal] = hno3Metal;
    if (metal.formula === 'Au' || metal.formula === 'Pt') {
      return {
        reacted: false,
        reasonZh: `${metal.nameZh}（${metal.formula}）电极电势极高，单一浓硝酸无法将其氧化溶解。`,
        hintZh: '提示：尝试同时加入 HCl 与 HNO₃（王水）。',
      };
    }
    const cation: IonId = metal.formula === 'Fe' ? 'Fe3+' : metal.defaultCation!;
    const nitrate = ensureIonicSpecies(cation, 'NO3-');
    const r = finalizeReaction({
      reactants: [metal.formula, 'HNO3'],
      products: [nitrate.formula, 'NO', 'H2O'],
      type: '氧化还原反应',
      activationEnergy: 26,
      baseRate: metal.stdPotential !== undefined ? Math.max(1.2, 2.8 - metal.stdPotential * 1.4) : 2.0,
      conditions,
      mechanismZh: `硝酸作为强氧化性酸直接氧化 ${metal.nameZh}，生成硝酸盐、NO 气体（遇空气变红棕）和水。`,
      effects: ['bubbles', 'color_shift'],
      solutionColor: nitrate.solutionColor ?? '#e6f1fa',
      gasColor: '#d99a64',
    });
    if (r) return r;
  }

  // ------------------------------------------------------------------
  // 8. AMPHOTERIC METAL / OXIDE / HYDROXIDE + STRONG BASE
  // ------------------------------------------------------------------
  const amphotericBase = findPair(
    nonWater,
    (s) => s.category === 'base' && s.strength === 'strong' && (s.formula === 'NaOH' || s.formula === 'KOH'),
    (s) => Boolean(s.amphoteric)
  );
  if (amphotericBase) {
    const [base, amph] = amphotericBase;
    const baseCat = base.ions!.cation;
    const isAl = amph.formula === 'Al' || amph.formula === 'Al2O3' || amph.formula === 'Al(OH)3';
    const isZn = amph.formula === 'Zn' || amph.formula === 'ZnO' || amph.formula === 'Zn(OH)2';
    if (isAl || isZn) {
      const anion: IonId = isAl ? 'AlO2-' : 'ZnO2^2-';
      const salt = ensureIonicSpecies(baseCat, anion);
      const isMetal = amph.category === 'metal';
      const isHydroxide = amph.category === 'base';
      const reactants = isMetal ? [amph.formula, base.formula, 'H2O'] : [amph.formula, base.formula];
      const products = isMetal ? [salt.formula, 'H2'] : [salt.formula, 'H2O'];
      if (isMetal && amph.formula === 'Zn' && !conditions.heating) {
        // Still allow Zn + NaOH gently, faster with heat
      }
      const r = finalizeReaction({
        reactants,
        products,
        type: isMetal ? '置换反应' : '两性溶解反应',
        activationEnergy: isMetal ? 30 : 22,
        baseRate: isHydroxide ? 2.8 : isMetal ? 2.0 : 1.7,
        conditions,
        mechanismZh: isMetal
          ? `两性金属 ${amph.formula} 与强碱溶液反应生成${salt.nameZh}并放出氢气。`
          : `两性物质 ${amph.formula} 溶于强碱，生成可溶性的${salt.nameZh}。`,
        effects: isMetal ? ['bubbles', 'color_shift'] : ['color_shift'],
      });
      if (r) return r;
    }
  }

  // Si + NaOH + H2O -> Na2SiO3 + 2 H2↑
  const siBase = findPair(
    nonWater,
    (s) => s.formula === 'Si',
    (s) => s.formula === 'NaOH'
  );
  if (siBase) {
    const r = finalizeReaction({
      reactants: ['Si', 'NaOH', 'H2O'],
      products: ['Na2SiO3', 'H2'],
      type: '氧化还原反应',
      activationEnergy: 30,
      baseRate: 1.9,
      conditions,
      mechanismZh: '单质硅与强碱溶液反应生成硅酸钠并释放氢气。',
      effects: ['bubbles'],
    });
    if (r) return r;
  }

  // ------------------------------------------------------------------
  // 9. SINGLE DISPLACEMENT: METAL + ACID (E° < 0 V)
  // ------------------------------------------------------------------
  const metalAcid = findPair(
    nonWater,
    (s) => s.category === 'metal' && s.stdPotential !== undefined && s.defaultCation !== undefined,
    (s) => s.category === 'acid' && s.ions !== undefined && s.formula !== 'H2SiO3'
  );
  if (metalAcid) {
    const [metal, acid] = metalAcid;
    if (metal.stdPotential! >= 0) {
      return {
        reacted: false,
        reasonZh: `${metal.nameZh}（E° = +${metal.stdPotential!.toFixed(2)}V）排在氢之后，无法从非氧化性酸 ${acid.formula} 中置换出氢气。`,
        hintZh: '提示：尝试强氧化性酸 HNO₃，或加热浓硫酸。',
      };
    }
    const anion = acid.ions!.anion;
    const salt = ensureIonicSpecies(metal.defaultCation!, anion);
    const acidBoost = acid.strength === 'strong' ? 1.25 : 0.65;
    const potentialFactor = Math.min(3.5, Math.abs(metal.stdPotential!) * 1.15);
    const r = finalizeReaction({
      reactants: [metal.formula, acid.formula],
      products: [salt.formula, 'H2'],
      type: '置换反应',
      activationEnergy: 22,
      baseRate: 1.2 * potentialFactor * acidBoost,
      conditions,
      mechanismZh: `${metal.nameZh}标准电极电势（${metal.stdPotential!.toFixed(2)}V）低于氢电极（0.00V），可置换酸中 H⁺ 放出 H₂。`,
      effects: ['bubbles', ...(Math.abs(metal.stdPotential!) > 1.8 ? (['steam'] as ParticleEffect[]) : [])],
      solutionColor: salt.solutionColor ?? '#e6f1fa',
    });
    if (r) return r;
  }

  // ------------------------------------------------------------------
  // 10. SINGLE DISPLACEMENT: METAL + SALT (E°(M1) < E°(M2))
  // ------------------------------------------------------------------
  const metalSalt = findPair(
    nonWater,
    (s) => s.category === 'metal' && s.stdPotential !== undefined && s.defaultCation !== undefined,
    (s) => s.category === 'salt' && s.ions !== undefined && s.solubility !== 'insoluble'
  );
  if (metalSalt) {
    const [metal, salt] = metalSalt;
    const targetCat = salt.ions!.cation;
    const targetDef = IONS[targetCat];
    const targetAnion = salt.ions!.anion;

    if (
      targetDef.stdPotential !== undefined &&
      targetCat !== 'H+' &&
      targetCat !== 'NH4+' &&
      metal.defaultCation !== targetCat
    ) {
      if (metal.stdPotential! < -2.4) {
        // Active alkali/Ca/Ba reacts preferentially with water first!
        const base = ensureIonicSpecies(metal.defaultCation!, 'OH-');
        const r = finalizeReaction({
          reactants: [metal.formula, 'H2O'],
          products: [base.formula, 'H2'],
          type: '置换反应',
          activationEnergy: 16,
          baseRate: 3.6,
          conditions,
          mechanismZh: `${metal.nameZh}过于活泼，在水溶液中优先与水反应生成 ${base.formula} 和 H₂，而不是直接置换盐溶液中的金属。`,
          effects: ['bubbles', 'flame', 'spark'],
        });
        if (r) return r;
      }

      if (metal.stdPotential! < targetDef.stdPotential) {
        const newSalt = ensureIonicSpecies(metal.defaultCation!, targetAnion);
        const displacedMetal = targetDef.formula;
        const deltaE = targetDef.stdPotential - metal.stdPotential!;
        const r = finalizeReaction({
          reactants: [metal.formula, salt.formula],
          products: [newSalt.formula, displacedMetal],
          type: '置换反应',
          activationEnergy: 26,
          baseRate: Math.max(0.85, Math.min(3.2, deltaE * 1.45)),
          conditions,
          mechanismZh: `电动势差 ΔE° = +${deltaE.toFixed(2)}V > 0：${metal.nameZh}将 ${targetDef.nameZh} 还原置换为金属 ${displacedMetal}。`,
          effects: ['precipitate', 'color_shift'],
          solutionColor: newSalt.solutionColor ?? '#e6f2fb',
          precipitateColor: getSpecies(displacedMetal)?.color,
        });
        if (r) return r;
      } else {
        return {
          reacted: false,
          reasonZh: `${metal.nameZh}（E° = ${metal.stdPotential!.toFixed(2)}V）还原性弱于 ${targetDef.formula}（E° = ${targetDef.stdPotential.toFixed(2)}V），无法发生置换反应。`,
        };
      }
    }
  }

  // ------------------------------------------------------------------
  // 11. HALOGEN DISPLACEMENT (E°(X1) > E°(X2): F2 > Cl2 > Br2 > I2)
  // ------------------------------------------------------------------
  const halogenSalt = findPair(
    nonWater,
    (s) => s.category === 'nonmetal' && s.defaultAnion !== undefined && s.stdPotential !== undefined,
    (s) => s.ions !== undefined && ['F-', 'Cl-', 'Br-', 'I-'].includes(s.ions.anion)
  );
  if (halogenSalt) {
    const [halogen, halide] = halogenSalt;
    const targetAnion = halide.ions!.anion;
    const targetDef = IONS[targetAnion];
    if (halogen.defaultAnion !== targetAnion && targetDef.stdPotential !== undefined) {
      if (halogen.stdPotential! > targetDef.stdPotential) {
        const x2Map: Record<string, string> = { 'F-': 'F2', 'Cl-': 'Cl2', 'Br-': 'Br2', 'I-': 'I2' };
        const newSalt = ensureIonicSpecies(halide.ions!.cation, halogen.defaultAnion!);
        const released = x2Map[targetAnion];
        const r = finalizeReaction({
          reactants: [halogen.formula, halide.formula],
          products: [newSalt.formula, released],
          type: '置换反应',
          activationEnergy: 20,
          baseRate: 2.2 + (halogen.stdPotential! - targetDef.stdPotential),
          conditions,
          mechanismZh: `卤素氧化性比较：E°(${halogen.formula}) = +${halogen.stdPotential!.toFixed(2)}V > E°(${released}) = +${targetDef.stdPotential.toFixed(2)}V，将 ${targetDef.nameZh} 氧化为 ${released}。`,
          effects: ['color_shift', ...(released === 'Cl2' ? (['bubbles'] as ParticleEffect[]) : [])],
          solutionColor: released === 'Br2' ? '#d98f4a' : released === 'I2' ? '#a67b35' : '#dff0c2',
        });
        if (r) return r;
      } else {
        return {
          reacted: false,
          reasonZh: `${halogen.nameZh} 氧化性弱于 ${targetDef.nameZh} 对应的卤素单质，无法发生置换。`,
        };
      }
    }
  }

  // ------------------------------------------------------------------
  // 12. DOUBLE REPLACEMENT / METATHESIS & ACID-BASE & DOUBLE HYDROLYSIS
  // Powered strictly by ion exchange + solubility rules + weak electrolyte/gas formation
  // ------------------------------------------------------------------
  const ionicPair = findPair(
    nonWater,
    (s) => Boolean(s.ions),
    (s) => Boolean(s.ions)
  );
  if (ionicPair) {
    const [A, B] = ionicPair;
    const c1 = A.ions!.cation;
    const a1 = A.ions!.anion;
    const c2 = B.ions!.cation;
    const a2 = B.ions!.anion;

    if (c1 !== c2 && a1 !== a2) {
      // Check Double Hydrolysis first (e.g. Al3+/Fe3+ + CO3^2-/S^2- + H2O)
      const solAD = getSolubility(c1, a2);
      const solCB = getSolubility(c2, a1);
      if (solAD === 'double_hydrolysis' || solCB === 'double_hydrolysis') {
        const hydCat = solAD === 'double_hydrolysis' ? c1 : c2;
        const hydAn = solAD === 'double_hydrolysis' ? a2 : a1;
        const specCat = solAD === 'double_hydrolysis' ? c2 : c1;
        const specAn = solAD === 'double_hydrolysis' ? a1 : a2;
        const precip = ensureIonicSpecies(hydCat, 'OH-');
        const gas = hydAn === 'CO3^2-' ? 'CO2' : 'H2S';
        const spectator = ensureIonicSpecies(specCat, specAn);
        const r = finalizeReaction({
          reactants: [A.formula, B.formula, 'H2O'],
          products: [precip.formula, gas, spectator.formula],
          type: '双水解反应',
          activationEnergy: 22,
          baseRate: 2.5,
          conditions,
          mechanismZh: `${IONS[hydCat].nameZh}与${IONS[hydAn].nameZh}相互促进水解，生成难溶氢氧化物沉淀 ${precip.formula} 与气体 ${gas}。`,
          effects: ['precipitate', 'bubbles'],
          precipitateColor: precip.color,
        });
        if (r) return r;
      }

      // Check Acid-Base Neutralization (H+ + OH- -> H2O)
      const isNeutralization =
        (c1 === 'H+' && a2 === 'OH-') || (c2 === 'H+' && a1 === 'OH-');

      // Check gas evolution driving force
      const gasAnion = (an: IonId, cat: IonId) =>
        cat === 'H+' && (an === 'CO3^2-' || an === 'HCO3-' || an === 'SO3^2-' || an === 'S^2-');
      const formsCO2 = gasAnion(a2, c1) || gasAnion(a1, c2);
      const formsSO2 = (c1 === 'H+' && a2 === 'SO3^2-') || (c2 === 'H+' && a1 === 'SO3^2-');
      const formsH2S = (c1 === 'H+' && a2 === 'S^2-') || (c2 === 'H+' && a1 === 'S^2-');
      const formsNH3 =
        ((c1 === 'NH4+' && a2 === 'OH-') || (c2 === 'NH4+' && a1 === 'OH-'));

      // Check weak acid formation (e.g. Na2SiO3 + HCl -> NaCl + H2SiO3↓)
      const formsWeakAcid =
        (c1 === 'H+' && (a2 === 'SiO3^2-' || a2 === 'F-' || a2 === 'ClO-' || a2 === 'PO4^3-')) ||
        (c2 === 'H+' && (a1 === 'SiO3^2-' || a1 === 'F-' || a1 === 'ClO-' || a1 === 'PO4^3-'));

      const hasPrecip =
        solAD === 'insoluble' ||
        solCB === 'insoluble' ||
        solAD === 'slightly' ||
        solCB === 'slightly';

      if (formsNH3) {
        const specCat = c1 === 'NH4+' ? c2 : c1;
        const specAn = c1 === 'NH4+' ? a1 : a2;
        const salt = ensureIonicSpecies(specCat, specAn);
        const r = finalizeReaction({
          reactants: [A.formula, B.formula],
          products: [salt.formula, 'NH3', 'H2O'],
          type: '复分解反应',
          activationEnergy: 30,
          baseRate: conditions.heating ? 2.6 : 1.1,
          conditions,
          mechanismZh: '铵盐与碱发生复分解反应，生成刺激性氨气 NH₃ 与水（加热可显著加快逸出）。',
          effects: ['bubbles', 'steam'],
        });
        if (r) return r;
      }

      if (formsSO2 || formsH2S || formsCO2) {
        const acidSp = A.category === 'acid' ? A : B;
        const saltSp = A.category === 'acid' ? B : A;
        const newSalt = ensureIonicSpecies(saltSp.ions!.cation, acidSp.ions!.anion);
        const gasFormula = formsSO2 ? 'SO2' : formsH2S ? 'H2S' : 'CO2';
        const products =
          gasFormula === 'H2S'
            ? [newSalt.formula, 'H2S']
            : [newSalt.formula, gasFormula, 'H2O'];
        const r = finalizeReaction({
          reactants: [A.formula, B.formula],
          products,
          type: '复分解反应',
          activationEnergy: 18,
          baseRate: acidSp.strength === 'strong' ? 3.1 : 1.5,
          conditions,
          mechanismZh: `强酸制弱酸并放出气体：${IONS[acidSp.ions!.cation].nameZh}与${IONS[saltSp.ions!.anion].nameZh}反应生成 ${gasFormula}↑。`,
          effects: ['bubbles', ...(getSolubility(saltSp.ions!.cation, acidSp.ions!.anion) === 'insoluble' ? (['precipitate'] as ParticleEffect[]) : [])],
          precipitateColor: getPrecipitateColor(saltSp.ions!.cation, acidSp.ions!.anion),
        });
        if (r) return r;
      }

      if (isNeutralization) {
        const p1 = ensureIonicSpecies(c1, a2);
        const p2 = ensureIonicSpecies(c2, a1);
        const r = finalizeReaction({
          reactants: [A.formula, B.formula],
          products: [p1.formula, p2.formula],
          type: '酸碱中和反应',
          activationEnergy: 12,
          baseRate: A.strength === 'strong' && B.strength === 'strong' ? 3.6 : 2.3,
          conditions,
          mechanismZh: `酸碱中和本质为 H⁺ + OH⁻ → H₂O，生成难电离的弱电解质水并显著放热。`,
          effects: ['color_shift', 'steam', ...(hasPrecip ? (['precipitate'] as ParticleEffect[]) : [])],
          precipitateColor: hasPrecip
            ? (solAD !== 'soluble' ? getPrecipitateColor(c1, a2) : getPrecipitateColor(c2, a1))
            : undefined,
          solutionColor: p1.solutionColor ?? p2.solutionColor ?? '#e3f1fc',
        });
        if (r) return r;
      }

      if (hasPrecip || formsWeakAcid) {
        const p1 = ensureIonicSpecies(c1, a2);
        const p2 = ensureIonicSpecies(c2, a1);
        const isGoldenRain = p1.formula === 'PbI2' || p2.formula === 'PbI2';
        const precipColor =
          solAD === 'insoluble' || solAD === 'slightly'
            ? getPrecipitateColor(c1, a2)
            : getPrecipitateColor(c2, a1);
        const drivingDesc =
          solAD === 'insoluble' || solAD === 'slightly'
            ? `生成难溶物 ${p1.nameZh}（${p1.formula}↓）`
            : solCB === 'insoluble' || solCB === 'slightly'
              ? `生成难溶物 ${p2.nameZh}（${p2.formula}↓）`
              : `强酸制弱酸`;

        const r = finalizeReaction({
          reactants: [A.formula, B.formula],
          products: [p1.formula, p2.formula],
          type: '复分解反应',
          activationEnergy: 15,
          baseRate: isGoldenRain ? 2.4 : 2.9,
          conditions,
          mechanismZh: `满足复分解离子互换驱动力：${drivingDesc}，降低溶液中自由离子浓度。`,
          effects: isGoldenRain ? ['golden_rain', 'precipitate'] : ['precipitate'],
          precipitateColor: precipColor,
          solutionColor:
            p1.phase === 'aq' && p1.solutionColor
              ? p1.solutionColor
              : p2.phase === 'aq' && p2.solutionColor
                ? p2.solutionColor
                : '#eaf3fb',
        });
        if (r) return r;
      }
    }
  }

  // ------------------------------------------------------------------
  // 13. ACID-BASE OXIDE REACTIONS (Basic oxide + Acid, Acidic oxide + Base, Oxide + Oxide)
  // ------------------------------------------------------------------
  const basicOxideAcid = findPair(
    nonWater,
    (s) => (s.category === 'oxide_basic' || s.category === 'oxide_amphoteric') && Boolean(s.defaultCation),
    (s) => s.category === 'acid' && Boolean(s.ions)
  );
  if (basicOxideAcid) {
    const [ox, acid] = basicOxideAcid;
    const salt = ensureIonicSpecies(ox.defaultCation!, acid.ions!.anion);
    const r = finalizeReaction({
      reactants: [ox.formula, acid.formula],
      products: [salt.formula, 'H2O'],
      type: '复分解反应',
      activationEnergy: 26,
      baseRate: 2.2,
      conditions,
      mechanismZh: `金属氧化物 ${ox.formula} 与酸发生反应，生成对应的盐 ${salt.nameZh} 和水。`,
      effects: ['color_shift', 'steam'],
      solutionColor: salt.solutionColor ?? '#e6f2fa',
    });
    if (r) return r;
  }

  const acidicOxideBase = findPair(
    nonWater,
    (s) => s.category === 'oxide_acidic' && Boolean(s.defaultAnion),
    (s) => s.category === 'base' && s.strength === 'strong' && Boolean(s.ions)
  );
  if (acidicOxideBase) {
    const [ox, base] = acidicOxideBase;
    if (ox.formula === 'SiO2' && !conditions.heating) {
      return {
        reacted: false,
        reasonZh: 'SiO₂ 与强碱反应速率较慢，通常需要加热条件。',
        hintZh: '开启酒精灯后再试。',
      };
    }
    const salt = ensureIonicSpecies(base.ions!.cation, ox.defaultAnion!);
    const r = finalizeReaction({
      reactants: [ox.formula, base.formula],
      products: [salt.formula, 'H2O'],
      type: '复分解反应',
      activationEnergy: ox.formula === 'SiO2' ? 42 : 20,
      baseRate: ox.formula === 'SiO2' ? 1.5 : 2.6,
      conditions,
      mechanismZh: `酸性氧化物 ${ox.formula} 被强碱吸收，生成 ${salt.nameZh} 和水。`,
      effects: salt.solubility === 'insoluble' ? ['precipitate'] : ['color_shift'],
      precipitateColor: salt.color,
    });
    if (r) return r;
  }

  const oxidePair = findPair(
    nonWater,
    (s) => s.category === 'oxide_basic' && Boolean(s.defaultCation),
    (s) => s.category === 'oxide_acidic' && Boolean(s.defaultAnion)
  );
  if (oxidePair && conditions.heating) {
    const [bOx, aOx] = oxidePair;
    const salt = ensureIonicSpecies(bOx.defaultCation!, aOx.defaultAnion!);
    const r = finalizeReaction({
      reactants: [bOx.formula, aOx.formula],
      products: [salt.formula],
      type: '化合反应',
      activationEnergy: 48,
      baseRate: 1.6,
      conditions,
      conditionLabel: '高温 △',
      mechanismZh: `碱性氧化物 ${bOx.formula} 与酸性氧化物 ${aOx.formula} 在高温下化合生成含氧酸盐。`,
      effects: ['flame', 'spark'],
    });
    if (r) return r;
  }

  // ------------------------------------------------------------------
  // 14. SYNTHESIS / COMBUSTION (Element + Element)
  // ------------------------------------------------------------------
  const metalNonmetal = findPair(
    nonWater,
    (s) => s.category === 'metal',
    (s) => s.category === 'nonmetal' && s.formula !== 'H2' && s.formula !== 'N2' && s.formula !== 'C' && s.formula !== 'Si' && s.formula !== 'B' && s.formula !== 'P'
  );
  if (metalNonmetal) {
    const [metal, nonmetal] = metalNonmetal;
    const product = buildHalideOrOxideProduct(metal, nonmetal);
    if (!product) {
      return {
        reacted: false,
        reasonZh: `${metal.nameZh}（${metal.formula}）化学性质极其稳定，不能直接与 ${nonmetal.nameZh}（${nonmetal.formula}）化合。`,
      };
    }

    const needsHeat =
      nonmetal.formula === 'O2'
        ? !['Na', 'K', 'Li', 'Ca', 'Ba'].includes(metal.formula)
        : nonmetal.formula === 'S'
          ? metal.formula !== 'Hg'
          : metal.formula === 'Au' || metal.formula === 'Pt';

    if (needsHeat && !conditions.heating) {
      return {
        reacted: false,
        reasonZh: `${metal.nameZh} 与 ${nonmetal.nameZh} 直接化合需要较高的活化能。`,
        hintZh: '请开启右侧酒精灯加热点燃反应。',
      };
    }

    const r = finalizeReaction({
      reactants: [metal.formula, nonmetal.formula],
      products: [product],
      type: '化合反应',
      activationEnergy: needsHeat ? 42 : 16,
      baseRate: nonmetal.formula === 'F2' || nonmetal.formula === 'Cl2' ? 3.2 : 2.6,
      conditions,
      conditionLabel: needsHeat ? '点燃/△' : undefined,
      mechanismZh: `金属 ${metal.nameZh} 失去电子被 ${nonmetal.nameZh} 氧化，直接化合生成 ${getSpecies(product)?.nameZh ?? product}。`,
      effects: nonmetal.formula === 'O2' ? ['flame', 'spark'] : ['spark', 'smoke'],
    });
    if (r) return r;
  }

  // Nonmetal + O2 combustion / oxidation
  const nonmetalO2 = findPair(
    nonWater,
    (s) => s.formula === 'O2',
    (s) => ['H2', 'C', 'S', 'P', 'Si', 'B', 'CO', 'SO2'].includes(s.formula)
  );
  if (nonmetalO2) {
    const [, nm] = nonmetalO2;
    const map: Record<string, { prod: string; heat: boolean; mech: string }> = {
      H2: { prod: 'H2O', heat: true, mech: '氢气燃烧剧烈放热，生成液态水（淡蓝色火焰）。' },
      C: { prod: 'CO2', heat: true, mech: '碳在氧气中充分燃烧生成二氧化碳。' },
      S: { prod: 'SO2', heat: true, mech: '硫在氧气中燃烧产生蓝紫色火焰与刺激性 SO₂。' },
      P: { prod: 'P2O5', heat: true, mech: '磷燃烧放出大量白烟，生成五氧化二磷。' },
      Si: { prod: 'SiO2', heat: true, mech: '高温下硅被氧气氧化生成二氧化硅。' },
      B: { prod: 'B2O3', heat: true, mech: '高温下硼与氧气化合生成氧化硼。' },
      CO: { prod: 'CO2', heat: true, mech: '一氧化碳燃烧放出大量热量，生成 CO₂。' },
      SO2: { prod: 'SO3', heat: true, mech: '二氧化硫在加热催化条件下氧化为三氧化硫。' },
    };
    const info = map[nm.formula];
    if (info) {
      if (info.heat && !conditions.heating) {
        return {
          reacted: false,
          reasonZh: `${nm.nameZh}（${nm.formula}）与 O₂ 在常温下难以自发燃烧。`,
          hintZh: '开启右侧酒精灯加热点燃。',
        };
      }
      const r = finalizeReaction({
        reactants: [nm.formula, 'O2'],
        products: [info.prod],
        type: '化合反应',
        activationEnergy: 38,
        baseRate: nm.formula === 'H2' || nm.formula === 'P' ? 3.5 : 2.5,
        conditions,
        conditionLabel: '点燃/△',
        mechanismZh: info.mech,
        effects: nm.formula === 'P' ? ['flame', 'smoke', 'spark'] : ['flame', 'spark'],
      });
      if (r) return r;
    }
  }

  // Nonmetal + H2
  const h2Halogen = findPair(
    nonWater,
    (s) => s.formula === 'H2',
    (s) => ['F2', 'Cl2', 'Br2', 'I2', 'N2', 'S'].includes(s.formula)
  );
  if (h2Halogen) {
    const [, nm] = h2Halogen;
    const map: Record<string, { prod: string; heat: boolean; mech: string }> = {
      F2: { prod: 'HF', heat: false, mech: '氢气与氟气在冷暗处即可爆炸化合生成氟化氢。' },
      Cl2: { prod: 'HCl', heat: true, mech: '氢气与氯气在点燃/光照下剧烈化合生成氯化氢。' },
      Br2: { prod: 'HBr', heat: true, mech: '加热条件下 H₂ 与 Br₂ 化合生成溴化氢。' },
      I2: { prod: 'HI', heat: true, mech: '加热条件下 H₂ 与 I₂ 可逆化合生成碘化氢。' },
      N2: { prod: 'NH3', heat: true, mech: '哈伯法合成氨：N₂ 与 H₂ 经高温高压催化生成 NH₃。' },
      S: { prod: 'H2S', heat: true, mech: '加热条件下 H₂ 与硫蒸气化合生成 H₂S。' },
    };
    const info = map[nm.formula];
    if (info) {
      if (info.heat && !conditions.heating) {
        return {
          reacted: false,
          reasonZh: `H₂ 与 ${nm.formula} 化合需要克服键能垒。`,
          hintZh: '请开启酒精灯加热。',
        };
      }
      const r = finalizeReaction({
        reactants: ['H2', nm.formula],
        products: [info.prod],
        type: '化合反应',
        activationEnergy: info.heat ? 42 : 12,
        baseRate: nm.formula === 'F2' ? 4.5 : nm.formula === 'Cl2' ? 3.2 : 1.7,
        conditions,
        conditionLabel: info.heat ? '高温/点燃' : undefined,
        mechanismZh: info.mech,
        effects: ['flame', 'spark'],
      });
      if (r) return r;
    }
  }

  // Phosphorus + Chlorine / Sulfur + Fluorine
  if (hasFormula('P') && hasFormula('Cl2')) {
    const prod = conditions.heating ? 'PCl5' : 'PCl3';
    const r = finalizeReaction({
      reactants: ['P', 'Cl2'],
      products: [prod],
      type: '化合反应',
      activationEnergy: 26,
      baseRate: 2.7,
      conditions,
      mechanismZh: conditions.heating ? '磷在过量氯气加热下生成五氯化磷。' : '磷与氯气化合生成三氯化磷。',
      effects: ['smoke', 'spark'],
    });
    if (r) return r;
  }
  if (hasFormula('S') && hasFormula('F2')) {
    const r = finalizeReaction({
      reactants: ['S', 'F2'],
      products: ['SF6'],
      type: '化合反应',
      activationEnergy: 20,
      baseRate: 3.1,
      conditions,
      mechanismZh: '硫在氟气中燃烧生成高度稳定的六氟化硫。',
      effects: ['flame', 'spark'],
    });
    if (r) return r;
  }

  // If no reaction matched, explain nicely using chemical principles
  if (nonWater.length === 1 && !conditions.heating && !conditions.powerOn) {
    const only = nonWater[0];
    return {
      reacted: false,
      reasonZh: `仅加入 ${only.nameZh}（${only.formula}）在常温常压下无法自行反应。`,
      hintZh: '再加入另一种反应物，或尝试开启酒精灯加热 / 直流电源电解。',
    };
  }

  // Helpful metal-oxide check hint
  const maybeMetalOx = nonWater.find((s) => s.category === 'oxide_basic' && getActiveOxideMetal(s.formula));
  if (maybeMetalOx && !conditions.heating) {
    return {
      reacted: false,
      reasonZh: `当前物质组合在常温（${Math.round(conditions.temperatureC)}°C）下未满足反应热力学或动力学驱动力。`,
      hintZh: '可以尝试加入酸/碱/盐，或开启酒精灯加热。',
    };
  }

  return {
    reacted: false,
    reasonZh: '当前物质组合不满足氧化还原（ΔE° > 0）、复分解（沉淀/气体/弱电解质）或热分解驱动力，未发生化学反应。',
    hintZh: '试试切换酒精灯加热、直流电源电解，或更换更具反应活性的试剂。',
  };
}
