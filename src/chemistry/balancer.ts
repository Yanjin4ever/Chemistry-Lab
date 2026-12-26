import { parseFormula } from './solubility';

/** Exact rational number using BigInt for zero-floating-point-error stoichiometry. */
class Frac {
  readonly n: bigint;
  readonly d: bigint;

  constructor(n: bigint, d: bigint = 1n) {
    if (d === 0n) throw new Error('Division by zero in Frac');
    if (n === 0n) {
      this.n = 0n;
      this.d = 1n;
      return;
    }
    const sign = d < 0n ? -1n : 1n;
    const g = bigGcd(n < 0n ? -n : n, d < 0n ? -d : d);
    this.n = (n * sign) / g;
    this.d = (d * sign) / g;
  }

  add(o: Frac): Frac {
    return new Frac(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o: Frac): Frac {
    return new Frac(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o: Frac): Frac {
    return new Frac(this.n * o.n, this.d * o.d);
  }
  div(o: Frac): Frac {
    return new Frac(this.n * o.d, this.d * o.n);
  }
  neg(): Frac {
    return new Frac(-this.n, this.d);
  }
  isZero(): boolean {
    return this.n === 0n;
  }
}

function bigGcd(a: bigint, b: bigint): bigint {
  let x = a;
  let y = b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === 0n ? 1n : x;
}

function bigLcm(a: bigint, b: bigint): bigint {
  return (a / bigGcd(a, b)) * b;
}

export interface BalancedEquation {
  reactants: { formula: string; coeff: number }[];
  products: { formula: string; coeff: number }[];
  balanced: boolean;
}

/**
 * Balances ANY chemical reaction equation using exact rational Gaussian elimination
 * on the element conservation matrix A * x = 0.
 * Returns null if the reaction violates conservation of mass or has no strictly positive integer solution.
 */
export function balanceEquation(
  reactantFormulas: string[],
  productFormulas: string[]
): BalancedEquation | null {
  const rUnique = reactantFormulas.filter(Boolean);
  const pUnique = productFormulas.filter(Boolean);
  const all = [...rUnique, ...pUnique];
  const nCols = all.length;
  if (nCols < 2 || rUnique.length === 0 || pUnique.length === 0) return null;

  const compositions = all.map((f) => parseFormula(f));
  const elementSet = new Set<string>();
  for (const comp of compositions) {
    for (const el of Object.keys(comp)) elementSet.add(el);
  }
  const elements = Array.from(elementSet);

  // Build matrix A where reactants are positive and products are negative
  const nRows = elements.length;
  const mat: Frac[][] = elements.map((el) =>
    all.map((_, col) => {
      const cnt = compositions[col][el] ?? 0;
      return new Frac(BigInt(col < rUnique.length ? cnt : -cnt));
    })
  );

  // Convert to Reduced Row Echelon Form (RREF)
  const pivotCols: number[] = [];
  let row = 0;
  for (let col = 0; col < nCols && row < nRows; col++) {
    let pivotRow = -1;
    for (let r = row; r < nRows; r++) {
      if (!mat[r][col].isZero()) {
        pivotRow = r;
        break;
      }
    }
    if (pivotRow === -1) continue;

    if (pivotRow !== row) {
      const tmp = mat[row];
      mat[row] = mat[pivotRow];
      mat[pivotRow] = tmp;
    }

    const pv = mat[row][col];
    for (let c = col; c < nCols; c++) {
      mat[row][c] = mat[row][c].div(pv);
    }

    for (let r = 0; r < nRows; r++) {
      if (r === row || mat[r][col].isZero()) continue;
      const factor = mat[r][col];
      for (let c = col; c < nCols; c++) {
        mat[r][c] = mat[r][c].sub(factor.mul(mat[row][c]));
      }
    }

    pivotCols.push(col);
    row++;
  }

  const pivotSet = new Set(pivotCols);
  const freeCols: number[] = [];
  for (let c = 0; c < nCols; c++) {
    if (!pivotSet.has(c)) freeCols.push(c);
  }

  if (freeCols.length === 0) return null;

  // Choose the first free column = 1 (for standard single-reaction equations nullity === 1).
  // If nullity > 1, try setting all free cols = 1 first.
  const vec: Frac[] = Array(nCols).fill(new Frac(0n));
  for (const fc of freeCols) {
    vec[fc] = new Frac(1n);
  }
  for (let i = 0; i < pivotCols.length; i++) {
    const pc = pivotCols[i];
    let sum = new Frac(0n);
    for (const fc of freeCols) {
      sum = sum.add(mat[i][fc].mul(vec[fc]));
    }
    vec[pc] = sum.neg();
  }

  // Require strictly positive coefficients for every species
  if (vec.some((v) => v.n <= 0n)) {
    // Try single basis vector if nullity > 1
    if (freeCols.length > 1) {
      for (const targetFree of freeCols) {
        const trial: Frac[] = Array(nCols).fill(new Frac(0n));
        trial[targetFree] = new Frac(1n);
        for (let i = 0; i < pivotCols.length; i++) {
          const pc = pivotCols[i];
          let sum = new Frac(0n);
          for (const fc of freeCols) {
            sum = sum.add(mat[i][fc].mul(trial[fc]));
          }
          trial[pc] = sum.neg();
        }
        if (trial.every((v) => v.n > 0n)) {
          return finalizeVector(trial, rUnique, pUnique, compositions, elements);
        }
      }
    }
    return null;
  }

  return finalizeVector(vec, rUnique, pUnique, compositions, elements);
}

function finalizeVector(
  vec: Frac[],
  rUnique: string[],
  pUnique: string[],
  compositions: Record<string, number>[],
  elements: string[]
): BalancedEquation | null {
  let lcm = 1n;
  for (const v of vec) lcm = bigLcm(lcm, v.d);
  let ints = vec.map((v) => (v.n * lcm) / v.d);
  let g = ints[0];
  for (let i = 1; i < ints.length; i++) g = bigGcd(g, ints[i]);
  ints = ints.map((x) => x / g);

  // Double-check exact atom conservation
  for (const el of elements) {
    let balance = 0n;
    for (let i = 0; i < ints.length; i++) {
      const cnt = BigInt(compositions[i][el] ?? 0);
      balance += (i < rUnique.length ? cnt : -cnt) * ints[i];
    }
    if (balance !== 0n) return null;
  }

  return {
    reactants: rUnique.map((formula, idx) => ({
      formula,
      coeff: Number(ints[idx]),
    })),
    products: pUnique.map((formula, idx) => ({
      formula,
      coeff: Number(ints[rUnique.length + idx]),
    })),
    balanced: true,
  };
}

/**
 * Compute standard enthalpy change ΔH°rxn (kJ/mol) via Hess's Law:
 * ΔH°rxn = Σ ν_p * ΔH°f(product) - Σ ν_r * ΔH°f(reactant)
 */
export function calculateDeltaH(
  eq: BalancedEquation,
  enthalpyLookup: (formula: string) => number
): number {
  let prodSum = 0;
  let reactSum = 0;
  for (const p of eq.products) {
    prodSum += p.coeff * enthalpyLookup(p.formula);
  }
  for (const r of eq.reactants) {
    reactSum += r.coeff * enthalpyLookup(r.formula);
  }
  return Math.round((prodSum - reactSum) * 10) / 10;
}
