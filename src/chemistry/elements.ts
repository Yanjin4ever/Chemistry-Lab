export interface ElementDef {
  symbol: string;
  atomicNumber: number;
  nameZh: string;
  atomicMass: number;
  electronegativity: number | null;
  category:
    | 'alkali'
    | 'alkaline_earth'
    | 'transition'
    | 'post_transition'
    | 'metalloid'
    | 'nonmetal'
    | 'halogen'
    | 'noble_gas';
  standardState: 's' | 'l' | 'g';
  /** Typical oxidation states observed in inorganic compounds */
  oxidationStates: number[];
}

/**
 * All 32 requested elements: H..Ca (1-20) plus Au, Ag, Cu, Fe, Zn, Pb, Ba, Pt, Mn, Hg, I, Br.
 */
export const ELEMENTS: Record<string, ElementDef> = {
  H: { symbol: 'H', atomicNumber: 1, nameZh: '氢', atomicMass: 1.008, electronegativity: 2.2, category: 'nonmetal', standardState: 'g', oxidationStates: [1, -1] },
  He: { symbol: 'He', atomicNumber: 2, nameZh: '氦', atomicMass: 4.003, electronegativity: null, category: 'noble_gas', standardState: 'g', oxidationStates: [0] },
  Li: { symbol: 'Li', atomicNumber: 3, nameZh: '锂', atomicMass: 6.941, electronegativity: 0.98, category: 'alkali', standardState: 's', oxidationStates: [1] },
  Be: { symbol: 'Be', atomicNumber: 4, nameZh: '铍', atomicMass: 9.012, electronegativity: 1.57, category: 'alkaline_earth', standardState: 's', oxidationStates: [2] },
  B: { symbol: 'B', atomicNumber: 5, nameZh: '硼', atomicMass: 10.81, electronegativity: 2.04, category: 'metalloid', standardState: 's', oxidationStates: [3] },
  C: { symbol: 'C', atomicNumber: 6, nameZh: '碳', atomicMass: 12.011, electronegativity: 2.55, category: 'nonmetal', standardState: 's', oxidationStates: [-4, 2, 4] },
  N: { symbol: 'N', atomicNumber: 7, nameZh: '氮', atomicMass: 14.007, electronegativity: 3.04, category: 'nonmetal', standardState: 'g', oxidationStates: [-3, 2, 3, 4, 5] },
  O: { symbol: 'O', atomicNumber: 8, nameZh: '氧', atomicMass: 15.999, electronegativity: 3.44, category: 'nonmetal', standardState: 'g', oxidationStates: [-2, -1] },
  F: { symbol: 'F', atomicNumber: 9, nameZh: '氟', atomicMass: 18.998, electronegativity: 3.98, category: 'halogen', standardState: 'g', oxidationStates: [-1] },
  Ne: { symbol: 'Ne', atomicNumber: 10, nameZh: '氖', atomicMass: 20.18, electronegativity: null, category: 'noble_gas', standardState: 'g', oxidationStates: [0] },
  Na: { symbol: 'Na', atomicNumber: 11, nameZh: '钠', atomicMass: 22.99, electronegativity: 0.93, category: 'alkali', standardState: 's', oxidationStates: [1] },
  Mg: { symbol: 'Mg', atomicNumber: 12, nameZh: '镁', atomicMass: 24.305, electronegativity: 1.31, category: 'alkaline_earth', standardState: 's', oxidationStates: [2] },
  Al: { symbol: 'Al', atomicNumber: 13, nameZh: '铝', atomicMass: 26.982, electronegativity: 1.61, category: 'post_transition', standardState: 's', oxidationStates: [3] },
  Si: { symbol: 'Si', atomicNumber: 14, nameZh: '硅', atomicMass: 28.086, electronegativity: 1.9, category: 'metalloid', standardState: 's', oxidationStates: [4, -4] },
  P: { symbol: 'P', atomicNumber: 15, nameZh: '磷', atomicMass: 30.974, electronegativity: 2.19, category: 'nonmetal', standardState: 's', oxidationStates: [-3, 3, 5] },
  S: { symbol: 'S', atomicNumber: 16, nameZh: '硫', atomicMass: 32.06, electronegativity: 2.58, category: 'nonmetal', standardState: 's', oxidationStates: [-2, 4, 6] },
  Cl: { symbol: 'Cl', atomicNumber: 17, nameZh: '氯', atomicMass: 35.45, electronegativity: 3.16, category: 'halogen', standardState: 'g', oxidationStates: [-1, 1, 5, 7] },
  Ar: { symbol: 'Ar', atomicNumber: 18, nameZh: '氩', atomicMass: 39.948, electronegativity: null, category: 'noble_gas', standardState: 'g', oxidationStates: [0] },
  K: { symbol: 'K', atomicNumber: 19, nameZh: '钾', atomicMass: 39.098, electronegativity: 0.82, category: 'alkali', standardState: 's', oxidationStates: [1] },
  Ca: { symbol: 'Ca', atomicNumber: 20, nameZh: '钙', atomicMass: 40.078, electronegativity: 1.0, category: 'alkaline_earth', standardState: 's', oxidationStates: [2] },
  Mn: { symbol: 'Mn', atomicNumber: 25, nameZh: '锰', atomicMass: 54.938, electronegativity: 1.55, category: 'transition', standardState: 's', oxidationStates: [2, 4, 6, 7] },
  Fe: { symbol: 'Fe', atomicNumber: 26, nameZh: '铁', atomicMass: 55.845, electronegativity: 1.83, category: 'transition', standardState: 's', oxidationStates: [2, 3] },
  Cu: { symbol: 'Cu', atomicNumber: 29, nameZh: '铜', atomicMass: 63.546, electronegativity: 1.9, category: 'transition', standardState: 's', oxidationStates: [1, 2] },
  Zn: { symbol: 'Zn', atomicNumber: 30, nameZh: '锌', atomicMass: 65.38, electronegativity: 1.65, category: 'transition', standardState: 's', oxidationStates: [2] },
  Br: { symbol: 'Br', atomicNumber: 35, nameZh: '溴', atomicMass: 79.904, electronegativity: 2.96, category: 'halogen', standardState: 'l', oxidationStates: [-1, 5] },
  Ag: { symbol: 'Ag', atomicNumber: 47, nameZh: '银', atomicMass: 107.868, electronegativity: 1.93, category: 'transition', standardState: 's', oxidationStates: [1] },
  I: { symbol: 'I', atomicNumber: 53, nameZh: '碘', atomicMass: 126.904, electronegativity: 2.66, category: 'halogen', standardState: 's', oxidationStates: [-1, 5] },
  Ba: { symbol: 'Ba', atomicNumber: 56, nameZh: '钡', atomicMass: 137.327, electronegativity: 0.89, category: 'alkaline_earth', standardState: 's', oxidationStates: [2] },
  Pt: { symbol: 'Pt', atomicNumber: 78, nameZh: '铂', atomicMass: 195.084, electronegativity: 2.28, category: 'transition', standardState: 's', oxidationStates: [2, 4] },
  Au: { symbol: 'Au', atomicNumber: 79, nameZh: '金', atomicMass: 196.967, electronegativity: 2.54, category: 'transition', standardState: 's', oxidationStates: [1, 3] },
  Hg: { symbol: 'Hg', atomicNumber: 80, nameZh: '汞', atomicMass: 200.592, electronegativity: 2.0, category: 'transition', standardState: 'l', oxidationStates: [1, 2] },
  Pb: { symbol: 'Pb', atomicNumber: 82, nameZh: '铅', atomicMass: 207.2, electronegativity: 1.87, category: 'post_transition', standardState: 's', oxidationStates: [2, 4] },
};

export const ELEMENT_LIST: ElementDef[] = Object.values(ELEMENTS).sort(
  (a, b) => a.atomicNumber - b.atomicNumber
);

export const NOBLE_GAS_SYMBOLS = new Set(['He', 'Ne', 'Ar']);
