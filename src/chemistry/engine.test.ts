import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS } from './elements';
import { buildIonicFormula, getSolubility, parseFormula } from './solubility';
import { balanceEquation } from './balancer';
import { simulateReaction, type ReactionConditions } from './engine';

const ROOM: ReactionConditions = { heating: false, temperatureC: 25, powerOn: false, voltage: 0 };
const HOT: ReactionConditions = { heating: true, temperatureC: 110, powerOn: false, voltage: 0 };
const ELEC: ReactionConditions = { heating: false, temperatureC: 25, powerOn: true, voltage: 6 };

function assertMassConserved(reactants: { formula: string; coeff: number }[], products: { formula: string; coeff: number }[]) {
  const left: Record<string, number> = {};
  const right: Record<string, number> = {};
  for (const r of reactants) {
    for (const [el, cnt] of Object.entries(parseFormula(r.formula))) {
      left[el] = (left[el] ?? 0) + cnt * r.coeff;
    }
  }
  for (const p of products) {
    for (const [el, cnt] of Object.entries(parseFormula(p.formula))) {
      right[el] = (right[el] ?? 0) + cnt * p.coeff;
    }
  }
  assert.deepEqual(left, right);
}

test('includes all 32 requested elements (1-20 + Au,Ag,Cu,Fe,Zn,Pb,Ba,Pt,Mn,Hg,I,Br)', () => {
  const required = [
    'H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca',
    'Au','Ag','Cu','Fe','Zn','Pb','Ba','Pt','Mn','Hg','I','Br',
  ];
  for (const sym of required) {
    assert.ok(ELEMENTS[sym], `Missing element ${sym}`);
  }
  assert.equal(Object.keys(ELEMENTS).length, 32);
});

test('algorithmic formula builder & solubility rules', () => {
  assert.equal(buildIonicFormula('Pb2+', 'NO3-').formula, 'Pb(NO3)2');
  assert.equal(buildIonicFormula('Fe3+', 'SO4^2-').formula, 'Fe2(SO4)3');
  assert.equal(buildIonicFormula('Ca2+', 'PO4^3-').formula, 'Ca3(PO4)2');
  assert.equal(getSolubility('Ag+', 'Cl-'), 'insoluble');
  assert.equal(getSolubility('Ag+', 'Br-'), 'insoluble');
  assert.equal(getSolubility('Ag+', 'I-'), 'insoluble');
  assert.equal(getSolubility('Ba2+', 'SO4^2-'), 'insoluble');
  assert.equal(getSolubility('Pb2+', 'I-'), 'insoluble');
  assert.equal(getSolubility('Na+', 'Cl-'), 'soluble');
  assert.equal(getSolubility('Al3+', 'CO3^2-'), 'double_hydrolysis');
});

test('exact rational equation balancer handles complex redox', () => {
  const eq = balanceEquation(['KMnO4', 'HCl'], ['KCl', 'MnCl2', 'Cl2', 'H2O']);
  assert.ok(eq);
  assertMassConserved(eq.reactants, eq.products);
  const coeffMap = Object.fromEntries([...eq.reactants, ...eq.products].map((x) => [x.formula, x.coeff]));
  assert.equal(coeffMap.KMnO4, 2);
  assert.equal(coeffMap.HCl, 16);
  assert.equal(coeffMap.Cl2, 5);
});

test('double replacement precipitation and neutralization with accurate ΔH', () => {
  const cuOH = simulateReaction(['CuSO4', 'NaOH'], ROOM);
  assert.equal(cuOH.reacted, true);
  if (cuOH.reacted) {
    assert.equal(cuOH.type, '复分解反应');
    assert.ok(cuOH.productFormulas.includes('Cu(OH)2'));
    assert.equal(cuOH.productMarkers['Cu(OH)2'], 'precipitate');
    assertMassConserved(cuOH.equation.reactants, cuOH.equation.products);
  }

  const neut = simulateReaction(['HCl', 'NaOH'], ROOM);
  assert.equal(neut.reacted, true);
  if (neut.reacted) {
    assert.equal(neut.type, '酸碱中和反应');
    assert.ok(neut.deltaH < -40 && neut.deltaH > -75, `Unexpected neutralization ΔH: ${neut.deltaH}`);
    assert.equal(neut.exothermic, true);
  }

  const golden = simulateReaction(['Pb(NO3)2', 'KI'], ROOM);
  assert.equal(golden.reacted, true);
  if (golden.reacted) {
    assert.ok(golden.productFormulas.includes('PbI2'));
    assert.ok(golden.effects.includes('golden_rain'));
  }

  const baSO4 = simulateReaction(['BaCl2', 'H2SO4'], ROOM);
  assert.equal(baSO4.reacted, true);
  if (baSO4.reacted) {
    assert.ok(baSO4.productFormulas.includes('BaSO4'));
    assert.equal(baSO4.productMarkers['BaSO4'], 'precipitate');
  }
});

test('single displacement & halogen redox follow standard potentials E°', () => {
  const feCu = simulateReaction(['Fe', 'CuSO4'], ROOM);
  assert.equal(feCu.reacted, true);
  if (feCu.reacted) {
    assert.ok(feCu.productFormulas.includes('Cu'));
    assert.ok(feCu.productFormulas.includes('FeSO4'));
    assertMassConserved(feCu.equation.reactants, feCu.equation.products);
  }

  const cuHCl = simulateReaction(['Cu', 'HCl'], ROOM);
  assert.equal(cuHCl.reacted, false);

  const clKI = simulateReaction(['Cl2', 'KI'], ROOM);
  assert.equal(clKI.reacted, true);
  if (clKI.reacted) {
    assert.ok(clKI.productFormulas.includes('I2'));
    assert.ok(clKI.productFormulas.includes('KCl'));
  }

  const naH2O = simulateReaction(['Na', 'H2O'], ROOM);
  assert.equal(naH2O.reacted, true);
  if (naH2O.reacted) {
    assert.ok(naH2O.productFormulas.includes('NaOH'));
    assert.ok(naH2O.productFormulas.includes('H2'));
    assert.equal(naH2O.exothermic, true);
  }
});

test('noble gases are inert and aqua regia dissolves Au and Pt', () => {
  assert.equal(simulateReaction(['He', 'O2'], HOT).reacted, false);
  assert.equal(simulateReaction(['Au', 'HNO3'], HOT).reacted, false);

  const auAR = simulateReaction(['Au', 'HNO3', 'HCl'], ROOM);
  assert.equal(auAR.reacted, true);
  if (auAR.reacted) {
    assert.equal(auAR.type, '氧化还原(王水)');
    assert.ok(auAR.productFormulas.includes('HAuCl4'));
    assertMassConserved(auAR.equation.reactants, auAR.equation.products);
  }

  const ptAR = simulateReaction(['Pt', 'HNO3', 'HCl'], ROOM);
  assert.equal(ptAR.reacted, true);
  if (ptAR.reacted) {
    assert.ok(ptAR.productFormulas.includes('PtCl4'));
    assertMassConserved(ptAR.equation.reactants, ptAR.equation.products);
  }
});

test('thermal decomposition, catalysis, and Arrhenius kinetics', () => {
  assert.equal(simulateReaction(['Cu(OH)2'], ROOM).reacted, false);

  const cuOHHot = simulateReaction(['Cu(OH)2'], HOT);
  assert.equal(cuOHHot.reacted, true);
  if (cuOHHot.reacted) {
    assert.equal(cuOHHot.type, '分解反应');
    assert.ok(cuOHHot.productFormulas.includes('CuO'));
    assert.equal(cuOHHot.exothermic, false);
    assertMassConserved(cuOHHot.equation.reactants, cuOHHot.equation.products);
  }

  const h2o2Cat = simulateReaction(['H2O2', 'MnO2'], ROOM);
  assert.equal(h2o2Cat.reacted, true);
  if (h2o2Cat.reacted) {
    assert.equal(h2o2Cat.catalyst, 'MnO2');
    assert.ok(h2o2Cat.productFormulas.includes('O2'));
  }

  // Arrhenius: higher temperature speeds up Zn + HCl
  const znCold = simulateReaction(['Zn', 'HCl'], ROOM);
  const znHot = simulateReaction(['Zn', 'HCl'], HOT);
  assert.equal(znCold.reacted && znHot.reacted, true);
  if (znCold.reacted && znHot.reacted) {
    assert.ok(znHot.rate > znCold.rate, `Expected hot rate (${znHot.rate}) > cold rate (${znCold.rate})`);
  }
});

test('electrolysis uses half-cell potential competition', () => {
  const waterElec = simulateReaction(['H2O'], ELEC);
  assert.equal(waterElec.reacted, true);
  if (waterElec.reacted) {
    assert.equal(waterElec.type, '电解反应');
    assert.ok(waterElec.productFormulas.includes('H2') && waterElec.productFormulas.includes('O2'));
    assert.equal(waterElec.exothermic, false);
  }

  const naclElec = simulateReaction(['NaCl', 'H2O'], ELEC);
  assert.equal(naclElec.reacted, true);
  if (naclElec.reacted) {
    assert.ok(naclElec.productFormulas.includes('NaOH'));
    assert.ok(naclElec.productFormulas.includes('Cl2'));
    assert.ok(naclElec.productFormulas.includes('H2'));
    assertMassConserved(naclElec.equation.reactants, naclElec.equation.products);
  }

  const cuso4Elec = simulateReaction(['CuSO4', 'H2O'], ELEC);
  assert.equal(cuso4Elec.reacted, true);
  if (cuso4Elec.reacted) {
    assert.ok(cuso4Elec.productFormulas.includes('Cu'));
    assert.ok(cuso4Elec.productFormulas.includes('O2'));
    assert.ok(cuso4Elec.productFormulas.includes('H2SO4'));
    assertMassConserved(cuso4Elec.equation.reactants, cuso4Elec.equation.products);
  }
});

test('amphoteric Al + NaOH and classic FeCl3 + KI / MnO2 + HCl redox', () => {
  const alBase = simulateReaction(['Al', 'NaOH', 'H2O'], ROOM);
  assert.equal(alBase.reacted, true);
  if (alBase.reacted) {
    assert.ok(alBase.productFormulas.includes('NaAlO2'));
    assert.ok(alBase.productFormulas.includes('H2'));
    assertMassConserved(alBase.equation.reactants, alBase.equation.products);
  }

  const mnCl = simulateReaction(['MnO2', 'HCl'], HOT);
  assert.equal(mnCl.reacted, true);
  if (mnCl.reacted) {
    assert.ok(mnCl.productFormulas.includes('Cl2'));
    assertMassConserved(mnCl.equation.reactants, mnCl.equation.products);
  }

  const kmn = simulateReaction(['KMnO4', 'HCl'], ROOM);
  assert.equal(kmn.reacted, true);
  if (kmn.reacted) {
    assert.ok(kmn.productFormulas.includes('Cl2'));
    assertMassConserved(kmn.equation.reactants, kmn.equation.products);
  }

  const hgO = simulateReaction(['HgO'], HOT);
  assert.equal(hgO.reacted, true);
  if (hgO.reacted) {
    assert.ok(hgO.productFormulas.includes('Hg'));
    assert.ok(hgO.productFormulas.includes('O2'));
    assertMassConserved(hgO.equation.reactants, hgO.equation.products);
  }
});
