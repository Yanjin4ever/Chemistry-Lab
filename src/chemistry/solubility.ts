export type IonId =
  | 'H+' | 'Li+' | 'Na+' | 'K+' | 'NH4+'
  | 'Be2+' | 'Mg2+' | 'Ca2+' | 'Ba2+'
  | 'Al3+' | 'Mn2+' | 'Fe2+' | 'Fe3+' | 'Cu2+' | 'Zn2+' | 'Ag+' | 'Hg2+' | 'Pb2+' | 'Au3+' | 'Pt4+'
  | 'OH-' | 'F-' | 'Cl-' | 'Br-' | 'I-' | 'NO3-' | 'ClO-' | 'ClO3-'
  | 'SO4^2-' | 'SO3^2-' | 'CO3^2-' | 'HCO3-' | 'S^2-' | 'SiO3^2-'
  | 'PO4^3-' | 'AlO2-' | 'ZnO2^2-' | 'MnO4-' | 'MnO4^2-' | 'AuCl4-';

export interface IonDef {
  id: IonId;
  formula: string;
  nameZh: string;
  charge: number;
  polyatomic: boolean;
  /** Standard enthalpy of formation in aqueous solution (kJ/mol) */
  deltaHfAq: number;
  /** Standard reduction potential E° (V) for cation -> M or X2 -> X- */
  stdPotential?: number;
  /** Characteristic aqueous ion color (hex or null if colorless) */
  color: string | null;
  /** Atom counts inside a single ion */
  atoms: Record<string, number>;
}

export const IONS: Record<IonId, IonDef> = {
  // Cations
  'H+': { id: 'H+', formula: 'H', nameZh: '氢离子', charge: 1, polyatomic: false, deltaHfAq: 0, stdPotential: 0.0, color: null, atoms: { H: 1 } },
  'Li+': { id: 'Li+', formula: 'Li', nameZh: '锂离子', charge: 1, polyatomic: false, deltaHfAq: -278.5, stdPotential: -3.04, color: null, atoms: { Li: 1 } },
  'Na+': { id: 'Na+', formula: 'Na', nameZh: '钠离子', charge: 1, polyatomic: false, deltaHfAq: -240.1, stdPotential: -2.71, color: null, atoms: { Na: 1 } },
  'K+': { id: 'K+', formula: 'K', nameZh: '钾离子', charge: 1, polyatomic: false, deltaHfAq: -252.4, stdPotential: -2.93, color: null, atoms: { K: 1 } },
  'NH4+': { id: 'NH4+', formula: 'NH4', nameZh: '铵根', charge: 1, polyatomic: true, deltaHfAq: -132.5, color: null, atoms: { N: 1, H: 4 } },
  'Be2+': { id: 'Be2+', formula: 'Be', nameZh: '铍离子', charge: 2, polyatomic: false, deltaHfAq: -382.8, stdPotential: -1.85, color: null, atoms: { Be: 1 } },
  'Mg2+': { id: 'Mg2+', formula: 'Mg', nameZh: '镁离子', charge: 2, polyatomic: false, deltaHfAq: -466.9, stdPotential: -2.37, color: null, atoms: { Mg: 1 } },
  'Ca2+': { id: 'Ca2+', formula: 'Ca', nameZh: '钙离子', charge: 2, polyatomic: false, deltaHfAq: -542.8, stdPotential: -2.87, color: null, atoms: { Ca: 1 } },
  'Ba2+': { id: 'Ba2+', formula: 'Ba', nameZh: '钡离子', charge: 2, polyatomic: false, deltaHfAq: -537.6, stdPotential: -2.91, color: null, atoms: { Ba: 1 } },
  'Al3+': { id: 'Al3+', formula: 'Al', nameZh: '铝离子', charge: 3, polyatomic: false, deltaHfAq: -538.4, stdPotential: -1.66, color: null, atoms: { Al: 1 } },
  'Mn2+': { id: 'Mn2+', formula: 'Mn', nameZh: '锰(II)离子', charge: 2, polyatomic: false, deltaHfAq: -220.8, stdPotential: -1.18, color: '#f3e1e8', atoms: { Mn: 1 } },
  'Fe2+': { id: 'Fe2+', formula: 'Fe', nameZh: '亚铁离子', charge: 2, polyatomic: false, deltaHfAq: -89.1, stdPotential: -0.44, color: '#a8d9b8', atoms: { Fe: 1 } },
  'Fe3+': { id: 'Fe3+', formula: 'Fe', nameZh: '铁离子', charge: 3, polyatomic: false, deltaHfAq: -48.5, stdPotential: -0.04, color: '#d7a24e', atoms: { Fe: 1 } },
  'Cu2+': { id: 'Cu2+', formula: 'Cu', nameZh: '铜离子', charge: 2, polyatomic: false, deltaHfAq: 64.8, stdPotential: 0.34, color: '#3b9be8', atoms: { Cu: 1 } },
  'Zn2+': { id: 'Zn2+', formula: 'Zn', nameZh: '锌离子', charge: 2, polyatomic: false, deltaHfAq: -153.9, stdPotential: -0.76, color: null, atoms: { Zn: 1 } },
  'Ag+': { id: 'Ag+', formula: 'Ag', nameZh: '银离子', charge: 1, polyatomic: false, deltaHfAq: 105.6, stdPotential: 0.80, color: null, atoms: { Ag: 1 } },
  'Hg2+': { id: 'Hg2+', formula: 'Hg', nameZh: '汞(II)离子', charge: 2, polyatomic: false, deltaHfAq: 171.1, stdPotential: 0.85, color: null, atoms: { Hg: 1 } },
  'Pb2+': { id: 'Pb2+', formula: 'Pb', nameZh: '铅离子', charge: 2, polyatomic: false, deltaHfAq: -1.7, stdPotential: -0.13, color: null, atoms: { Pb: 1 } },
  'Au3+': { id: 'Au3+', formula: 'Au', nameZh: '金(III)离子', charge: 3, polyatomic: false, deltaHfAq: 378.0, stdPotential: 1.50, color: '#e6b83f', atoms: { Au: 1 } },
  'Pt4+': { id: 'Pt4+', formula: 'Pt', nameZh: '铂(IV)离子', charge: 4, polyatomic: false, deltaHfAq: 420.0, stdPotential: 1.19, color: '#d99e42', atoms: { Pt: 1 } },

  // Anions
  'OH-': { id: 'OH-', formula: 'OH', nameZh: '氢氧根', charge: -1, polyatomic: true, deltaHfAq: -230.0, color: null, atoms: { O: 1, H: 1 } },
  'F-': { id: 'F-', formula: 'F', nameZh: '氟离子', charge: -1, polyatomic: false, deltaHfAq: -332.6, stdPotential: 2.87, color: null, atoms: { F: 1 } },
  'Cl-': { id: 'Cl-', formula: 'Cl', nameZh: '氯离子', charge: -1, polyatomic: false, deltaHfAq: -167.2, stdPotential: 1.36, color: null, atoms: { Cl: 1 } },
  'Br-': { id: 'Br-', formula: 'Br', nameZh: '溴离子', charge: -1, polyatomic: false, deltaHfAq: -121.6, stdPotential: 1.07, color: null, atoms: { Br: 1 } },
  'I-': { id: 'I-', formula: 'I', nameZh: '碘离子', charge: -1, polyatomic: false, deltaHfAq: -55.2, stdPotential: 0.54, color: null, atoms: { I: 1 } },
  'NO3-': { id: 'NO3-', formula: 'NO3', nameZh: '硝酸根', charge: -1, polyatomic: true, deltaHfAq: -207.4, color: null, atoms: { N: 1, O: 3 } },
  'ClO-': { id: 'ClO-', formula: 'ClO', nameZh: '次氯酸根', charge: -1, polyatomic: true, deltaHfAq: -107.1, color: null, atoms: { Cl: 1, O: 1 } },
  'ClO3-': { id: 'ClO3-', formula: 'ClO3', nameZh: '氯酸根', charge: -1, polyatomic: true, deltaHfAq: -104.0, color: null, atoms: { Cl: 1, O: 3 } },
  'SO4^2-': { id: 'SO4^2-', formula: 'SO4', nameZh: '硫酸根', charge: -2, polyatomic: true, deltaHfAq: -909.3, color: null, atoms: { S: 1, O: 4 } },
  'SO3^2-': { id: 'SO3^2-', formula: 'SO3', nameZh: '亚硫酸根', charge: -2, polyatomic: true, deltaHfAq: -635.5, color: null, atoms: { S: 1, O: 3 } },
  'CO3^2-': { id: 'CO3^2-', formula: 'CO3', nameZh: '碳酸根', charge: -2, polyatomic: true, deltaHfAq: -677.1, color: null, atoms: { C: 1, O: 3 } },
  'HCO3-': { id: 'HCO3-', formula: 'HCO3', nameZh: '碳酸氢根', charge: -1, polyatomic: true, deltaHfAq: -692.0, color: null, atoms: { H: 1, C: 1, O: 3 } },
  'S^2-': { id: 'S^2-', formula: 'S', nameZh: '硫离子', charge: -2, polyatomic: false, deltaHfAq: 33.1, color: null, atoms: { S: 1 } },
  'SiO3^2-': { id: 'SiO3^2-', formula: 'SiO3', nameZh: '硅酸根', charge: -2, polyatomic: true, deltaHfAq: -1120.0, color: null, atoms: { Si: 1, O: 3 } },
  'PO4^3-': { id: 'PO4^3-', formula: 'PO4', nameZh: '磷酸根', charge: -3, polyatomic: true, deltaHfAq: -1277.4, color: null, atoms: { P: 1, O: 4 } },
  'AlO2-': { id: 'AlO2-', formula: 'AlO2', nameZh: '偏铝酸根', charge: -1, polyatomic: true, deltaHfAq: -926.0, color: null, atoms: { Al: 1, O: 2 } },
  'ZnO2^2-': { id: 'ZnO2^2-', formula: 'ZnO2', nameZh: '偏锌酸根', charge: -2, polyatomic: true, deltaHfAq: -620.0, color: null, atoms: { Zn: 1, O: 2 } },
  'MnO4-': { id: 'MnO4-', formula: 'MnO4', nameZh: '高锰酸根', charge: -1, polyatomic: true, deltaHfAq: -541.4, color: '#7c2b9e', atoms: { Mn: 1, O: 4 } },
  'MnO4^2-': { id: 'MnO4^2-', formula: 'MnO4', nameZh: '锰酸根', charge: -2, polyatomic: true, deltaHfAq: -653.0, color: '#1b7a58', atoms: { Mn: 1, O: 4 } },
  'AuCl4-': { id: 'AuCl4-', formula: 'AuCl4', nameZh: '四氯合金酸根', charge: -1, polyatomic: true, deltaHfAq: -322.2, color: '#e8b931', atoms: { Au: 1, Cl: 4 } },
};

export type Solubility = 'soluble' | 'slightly' | 'insoluble' | 'double_hydrolysis';

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function buildIonicFormula(cation: IonId, anion: IonId): {
  formula: string;
  cationCount: number;
  anionCount: number;
  atoms: Record<string, number>;
  deltaHfAq: number;
} {
  const c = IONS[cation];
  const a = IONS[anion];
  const g = gcd(c.charge, Math.abs(a.charge));
  const cationCount = Math.abs(a.charge) / g;
  const anionCount = c.charge / g;

  // Water special case for H+ + OH-
  if (cation === 'H+' && anion === 'OH-') {
    return {
      formula: 'H2O',
      cationCount: 1,
      anionCount: 1,
      atoms: { H: 2, O: 1 },
      deltaHfAq: -285.8,
    };
  }

  const cStr =
    cationCount > 1
      ? c.polyatomic
        ? `(${c.formula})${cationCount}`
        : `${c.formula}${cationCount}`
      : c.formula;
  const aStr =
    anionCount > 1
      ? a.polyatomic
        ? `(${a.formula})${anionCount}`
        : `${a.formula}${anionCount}`
      : a.formula;

  const atoms: Record<string, number> = {};
  for (const [el, cnt] of Object.entries(c.atoms)) {
    atoms[el] = (atoms[el] ?? 0) + cnt * cationCount;
  }
  for (const [el, cnt] of Object.entries(a.atoms)) {
    atoms[el] = (atoms[el] ?? 0) + cnt * anionCount;
  }

  return {
    formula: `${cStr}${aStr}`,
    cationCount,
    anionCount,
    atoms,
    deltaHfAq: +(c.deltaHfAq * cationCount + a.deltaHfAq * anionCount).toFixed(1),
  };
}

/**
 * Rule-based inorganic aqueous solubility table (25°C).
 */
export function getSolubility(cation: IonId, anion: IonId): Solubility {
  if (cation === 'H+' && anion === 'OH-') return 'soluble';
  if (cation === 'H+') return anion === 'SiO3^2-' ? 'insoluble' : 'soluble';

  // Alkali metal, NH4+, NO3-, ClO-, ClO3-, MnO4-, AuCl4- salts are broadly soluble
  if (
    cation === 'K+' ||
    cation === 'Na+' ||
    cation === 'Li+' ||
    cation === 'NH4+'
  ) {
    return 'soluble';
  }
  if (
    anion === 'NO3-' ||
    anion === 'ClO-' ||
    anion === 'ClO3-' ||
    anion === 'MnO4-' ||
    anion === 'MnO4^2-' ||
    anion === 'AuCl4-' ||
    anion === 'HCO3-' ||
    anion === 'AlO2-'
  ) {
    return 'soluble';
  }

  // Double hydrolysis cases in aqueous solution
  if (
    (cation === 'Al3+' && (anion === 'CO3^2-' || anion === 'S^2-')) ||
    (cation === 'Fe3+' && anion === 'CO3^2-')
  ) {
    return 'double_hydrolysis';
  }

  // Hydroxides
  if (anion === 'OH-') {
    if (cation === 'Ba2+') return 'soluble';
    if (cation === 'Ca2+') return 'slightly';
    return 'insoluble';
  }

  // Halides: F-, Cl-, Br-, I-
  if (anion === 'F-') {
    if (cation === 'Ag+') return 'soluble';
    if (cation === 'Ca2+' || cation === 'Mg2+' || cation === 'Ba2+' || cation === 'Pb2+' || cation === 'Be2+') {
      return 'insoluble';
    }
    return 'soluble';
  }
  if (anion === 'Cl-') {
    if (cation === 'Ag+') return 'insoluble';
    if (cation === 'Pb2+') return 'slightly';
    return 'soluble';
  }
  if (anion === 'Br-') {
    if (cation === 'Ag+') return 'insoluble';
    if (cation === 'Pb2+') return 'slightly';
    return 'soluble';
  }
  if (anion === 'I-') {
    if (cation === 'Ag+' || cation === 'Hg2+' || cation === 'Pb2+') return 'insoluble';
    return 'soluble';
  }

  // Sulfates
  if (anion === 'SO4^2-') {
    if (cation === 'Ba2+' || cation === 'Pb2+') return 'insoluble';
    if (cation === 'Ca2+' || cation === 'Ag+') return 'slightly';
    return 'soluble';
  }

  // Sulfides
  if (anion === 'S^2-') {
    if (cation === 'Ca2+' || cation === 'Mg2+' || cation === 'Ba2+') return 'slightly';
    return 'insoluble';
  }

  // Carbonates, Sulfites, Silicates, Phosphates
  if (anion === 'CO3^2-' || anion === 'SO3^2-' || anion === 'SiO3^2-' || anion === 'PO4^3-') {
    if (cation === 'Mg2+' && anion === 'CO3^2-') return 'slightly';
    return 'insoluble';
  }

  return 'soluble';
}

/**
 * Predict precipitate color directly from cation/anion electronic properties.
 */
export function getPrecipitateColor(cation: IonId, anion: IonId): string {
  if (anion === 'S^2-') {
    if (cation === 'Zn2+') return '#f3f4f6';
    if (cation === 'Mn2+') return '#e6b8b8';
    return '#22262d'; // CuS, FeS, PbS, Ag2S, HgS are black/dark
  }
  if (anion === 'OH-') {
    if (cation === 'Cu2+') return '#2ea3e0';
    if (cation === 'Fe3+') return '#a64329';
    if (cation === 'Fe2+') return '#c9dfd0';
    if (cation === 'Mn2+') return '#f0ece9';
    return '#f2f5f8'; // Al(OH)3, Mg(OH)2, Zn(OH)2, Pb(OH)2, Ca(OH)2 white
  }
  if (anion === 'I-') {
    if (cation === 'Pb2+') return '#eab308'; // Golden rain
    if (cation === 'Hg2+') return '#dc3b2f'; // Scarlet HgI2
    if (cation === 'Ag+') return '#e8d778'; // Yellow AgI
  }
  if (anion === 'Br-') {
    if (cation === 'Ag+') return '#f1e8b8'; // Pale yellow AgBr
  }
  if (anion === 'Cl-') {
    if (cation === 'Ag+' || cation === 'Pb2+') return '#f4f7fa';
  }
  if (anion === 'CO3^2-') {
    if (cation === 'Cu2+') return '#3ca69a';
    if (cation === 'Ag+') return '#e5df99';
    return '#f4f7fa';
  }
  if (anion === 'PO4^3-') {
    if (cation === 'Ag+') return '#e9d35b';
    return '#f1f4f8';
  }
  return '#f2f5f8';
}

/**
 * Parse a chemical formula string like "Pb(NO3)2" or "Fe2O3" into element counts.
 */
export function parseFormula(formula: string): Record<string, number> {
  const stack: Record<string, number>[] = [{}];
  let i = 0;

  while (i < formula.length) {
    const ch = formula[i];
    if (ch === '(') {
      stack.push({});
      i++;
    } else if (ch === ')') {
      i++;
      let numStr = '';
      while (i < formula.length && /\d/.test(formula[i])) {
        numStr += formula[i++];
      }
      const mult = numStr ? parseInt(numStr, 10) : 1;
      const top = stack.pop();
      if (!top || stack.length === 0) {
        throw new Error(`Invalid formula parentheses: ${formula}`);
      }
      const parent = stack[stack.length - 1];
      for (const [el, cnt] of Object.entries(top)) {
        parent[el] = (parent[el] ?? 0) + cnt * mult;
      }
    } else if (/[A-Z]/.test(ch)) {
      let el = ch;
      i++;
      while (i < formula.length && /[a-z]/.test(formula[i])) {
        el += formula[i++];
      }
      let numStr = '';
      while (i < formula.length && /\d/.test(formula[i])) {
        numStr += formula[i++];
      }
      const cnt = numStr ? parseInt(numStr, 10) : 1;
      const top = stack[stack.length - 1];
      top[el] = (top[el] ?? 0) + cnt;
    } else {
      i++;
    }
  }

  return stack[0];
}
