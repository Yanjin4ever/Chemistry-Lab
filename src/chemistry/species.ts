import {
  buildIonicFormula,
  getPrecipitateColor,
  getSolubility,
  IONS,
  type IonId,
  parseFormula,
} from './solubility';
import { ELEMENTS } from './elements';

export type SpeciesCategory =
  | 'metal'
  | 'nonmetal'
  | 'noble_gas'
  | 'acid'
  | 'base'
  | 'salt'
  | 'oxide_basic'
  | 'oxide_acidic'
  | 'oxide_amphoteric'
  | 'oxide_neutral'
  | 'peroxide'
  | 'hydride'
  | 'water';

export type Phase = 's' | 'l' | 'g' | 'aq';

export interface SpeciesDef {
  formula: string;
  nameZh: string;
  category: SpeciesCategory;
  phase: Phase;
  /** Standard enthalpy of formation ΔH°f (kJ/mol) */
  deltaHf: number;
  /** Color of solid/liquid/gas sample */
  color: string;
  /** Color when dissolved in aqueous solution (null = colorless) */
  solutionColor: string | null;
  /** Dissociation descriptor for electrolytes */
  ions?: { cation: IonId; anion: IonId };
  /** Acid or base strength */
  strength?: 'strong' | 'weak';
  /** Is this an oxidizing acid (HNO3, conc H2SO4)? */
  oxidizingAcid?: boolean;
  /** Standard reduction potential E° (V) for metals (M^n+/M) or nonmetals (X2/X-) */
  stdPotential?: number;
  /** Metal cation typically formed when metal oxidizes */
  defaultCation?: IonId;
  /** Halide anion formed when halogen reduces */
  defaultAnion?: IonId;
  /** Amphoteric character (reacts with both strong acid and strong base) */
  amphoteric?: boolean;
  /** Starter reagent available immediately on game load */
  starter?: boolean;
  /** Visual solubility tag */
  solubility?: 'soluble' | 'slightly' | 'insoluble';
  /** Thermal decomposition products if heat is applied */
  thermalProducts?: {
    products: string[];
    minTempC: number;
    activationEnergy: number;
    noteZh: string;
    catalyst?: string;
  };
  /** Concise chemical note */
  noteZh?: string;
}

const RAW_SPECIES: SpeciesDef[] = [
  // ======================== WATER & NOBLE GASES ========================
  { formula: 'H2O', nameZh: '水', category: 'water', phase: 'l', deltaHf: -285.8, color: '#cfe8f8', solutionColor: '#e4f2fc', starter: true, noteZh: '极性溶剂，可发生电解' },
  { formula: 'He', nameZh: '氦气', category: 'noble_gas', phase: 'g', deltaHf: 0, color: '#e6eff8', solutionColor: null, noteZh: '惰性气体，极难反应' },
  { formula: 'Ne', nameZh: '氖气', category: 'noble_gas', phase: 'g', deltaHf: 0, color: '#e6eff8', solutionColor: null, noteZh: '惰性气体，极难反应' },
  { formula: 'Ar', nameZh: '氩气', category: 'noble_gas', phase: 'g', deltaHf: 0, color: '#e6eff8', solutionColor: null, noteZh: '惰性气体，极难反应' },

  // ======================== METALS (incl. 1-20 & Au,Ag,Cu,Fe,Zn,Pb,Ba,Pt,Mn,Hg) ========================
  { formula: 'Li', nameZh: '锂', category: 'metal', phase: 's', deltaHf: 0, color: '#c4ccd6', solutionColor: null, stdPotential: -3.04, defaultCation: 'Li+', noteZh: '最轻的碱金属，遇水放氢' },
  { formula: 'Na', nameZh: '钠', category: 'metal', phase: 's', deltaHf: 0, color: '#c8d0da', solutionColor: null, stdPotential: -2.71, defaultCation: 'Na+', starter: true, noteZh: '活泼碱金属，遇水剧烈放热' },
  { formula: 'K', nameZh: '钾', category: 'metal', phase: 's', deltaHf: 0, color: '#bfc8d4', solutionColor: null, stdPotential: -2.93, defaultCation: 'K+', noteZh: '极活泼碱金属，遇水剧烈反应' },
  { formula: 'Be', nameZh: '铍', category: 'metal', phase: 's', deltaHf: 0, color: '#9ea8b3', solutionColor: null, stdPotential: -1.85, defaultCation: 'Be2+', amphoteric: true, noteZh: '两性轻金属' },
  { formula: 'Mg', nameZh: '镁', category: 'metal', phase: 's', deltaHf: 0, color: '#cfd6de', solutionColor: null, stdPotential: -2.37, defaultCation: 'Mg2+', starter: true, noteZh: '活泼金属，燃烧发出耀眼白光' },
  { formula: 'Ca', nameZh: '钙', category: 'metal', phase: 's', deltaHf: 0, color: '#d0d4d8', solutionColor: null, stdPotential: -2.87, defaultCation: 'Ca2+', noteZh: '碱土金属，常温与水反应' },
  { formula: 'Ba', nameZh: '钡', category: 'metal', phase: 's', deltaHf: 0, color: '#c5c9cf', solutionColor: null, stdPotential: -2.91, defaultCation: 'Ba2+', noteZh: '活泼碱土金属' },
  { formula: 'Al', nameZh: '铝', category: 'metal', phase: 's', deltaHf: 0, color: '#d2d8e0', solutionColor: null, stdPotential: -1.66, defaultCation: 'Al3+', amphoteric: true, noteZh: '两性金属，可与酸或强碱反应' },
  { formula: 'Mn', nameZh: '锰', category: 'metal', phase: 's', deltaHf: 0, color: '#a8a9b2', solutionColor: null, stdPotential: -1.18, defaultCation: 'Mn2+', noteZh: '较活泼过渡金属' },
  { formula: 'Zn', nameZh: '锌', category: 'metal', phase: 's', deltaHf: 0, color: '#aeb9c4', solutionColor: null, stdPotential: -0.76, defaultCation: 'Zn2+', amphoteric: true, starter: true, noteZh: '两性过渡金属，常用作还原剂' },
  { formula: 'Fe', nameZh: '铁', category: 'metal', phase: 's', deltaHf: 0, color: '#7e8894', solutionColor: null, stdPotential: -0.44, defaultCation: 'Fe2+', starter: true, noteZh: '常见还原性金属，可显+2/+3价' },
  { formula: 'Pb', nameZh: '铅', category: 'metal', phase: 's', deltaHf: 0, color: '#6b737e', solutionColor: null, stdPotential: -0.13, defaultCation: 'Pb2+', noteZh: '重金属，E°略低于氢' },
  { formula: 'Cu', nameZh: '铜', category: 'metal', phase: 's', deltaHf: 0, color: '#c97848', solutionColor: null, stdPotential: 0.34, defaultCation: 'Cu2+', starter: true, noteZh: '不溶于非氧化性酸' },
  { formula: 'Ag', nameZh: '银', category: 'metal', phase: 's', deltaHf: 0, color: '#d9dfe6', solutionColor: null, stdPotential: 0.80, defaultCation: 'Ag+', noteZh: '贵金属，可被硝酸溶解' },
  { formula: 'Hg', nameZh: '汞', category: 'metal', phase: 'l', deltaHf: 0, color: '#b9c1cb', solutionColor: null, stdPotential: 0.85, defaultCation: 'Hg2+', noteZh: '常温唯一的液态金属' },
  { formula: 'Pt', nameZh: '铂', category: 'metal', phase: 's', deltaHf: 0, color: '#c8cfd6', solutionColor: null, stdPotential: 1.19, defaultCation: 'Pt4+', noteZh: '惰性贵金属，仅溶于王水' },
  { formula: 'Au', nameZh: '金', category: 'metal', phase: 's', deltaHf: 0, color: '#e5b83b', solutionColor: null, stdPotential: 1.50, defaultCation: 'Au3+', noteZh: '最稳定金属之一，仅溶于王水' },

  // ======================== NONMETALS ========================
  { formula: 'H2', nameZh: '氢气', category: 'nonmetal', phase: 'g', deltaHf: 0, color: '#e8f1fa', solutionColor: null, stdPotential: 0.0, noteZh: '可燃性还原气体' },
  { formula: 'O2', nameZh: '氧气', category: 'nonmetal', phase: 'g', deltaHf: 0, color: '#d4e9fb', solutionColor: null, stdPotential: 1.23, starter: true, noteZh: '强氧化性助燃气体' },
  { formula: 'N2', nameZh: '氮气', category: 'nonmetal', phase: 'g', deltaHf: 0, color: '#e1ebf5', solutionColor: null, noteZh: '氮氮三键稳定，需高温高压催化反应' },
  { formula: 'C', nameZh: '碳', category: 'nonmetal', phase: 's', deltaHf: 0, color: '#394048', solutionColor: null, noteZh: '高温下为强还原剂' },
  { formula: 'S', nameZh: '硫', category: 'nonmetal', phase: 's', deltaHf: 0, color: '#e4c94b', solutionColor: null, noteZh: '淡黄色非金属固体' },
  { formula: 'P', nameZh: '磷', category: 'nonmetal', phase: 's', deltaHf: 0, color: '#c45e41', solutionColor: null, noteZh: '易燃，生成五氧化二磷' },
  { formula: 'Si', nameZh: '硅', category: 'nonmetal', phase: 's', deltaHf: 0, color: '#5c6673', solutionColor: null, noteZh: '类金属，可与强碱或氟气反应' },
  { formula: 'B', nameZh: '硼', category: 'nonmetal', phase: 's', deltaHf: 0, color: '#595452', solutionColor: null, noteZh: '类金属，高温可氧化' },
  { formula: 'F2', nameZh: '氟气', category: 'nonmetal', phase: 'g', deltaHf: 0, color: '#dce69e', solutionColor: null, stdPotential: 2.87, defaultAnion: 'F-', noteZh: '最强氧化性单质，遇水置换O2' },
  { formula: 'Cl2', nameZh: '氯气', category: 'nonmetal', phase: 'g', deltaHf: 0, color: '#c8df88', solutionColor: '#e4f0b8', stdPotential: 1.36, defaultAnion: 'Cl-', starter: true, noteZh: '黄绿色强氧化性卤素' },
  { formula: 'Br2', nameZh: '溴', category: 'nonmetal', phase: 'l', deltaHf: 0, color: '#9c4324', solutionColor: '#d98f4a', stdPotential: 1.07, defaultAnion: 'Br-', noteZh: '深红棕色挥发性液体' },
  { formula: 'I2', nameZh: '碘', category: 'nonmetal', phase: 's', deltaHf: 0, color: '#524066', solutionColor: '#b38844', stdPotential: 0.54, defaultAnion: 'I-', noteZh: '紫黑色晶体，可升华' },

  // ======================== ACIDS ========================
  { formula: 'HCl', nameZh: '盐酸', category: 'acid', phase: 'aq', deltaHf: -167.2, color: '#eef4fa', solutionColor: null, ions: { cation: 'H+', anion: 'Cl-' }, strength: 'strong', starter: true, noteZh: '强酸，非氧化性' },
  { formula: 'H2SO4', nameZh: '硫酸', category: 'acid', phase: 'aq', deltaHf: -909.3, color: '#eef4fa', solutionColor: null, ions: { cation: 'H+', anion: 'SO4^2-' }, strength: 'strong', oxidizingAcid: true, starter: true, noteZh: '强酸，热浓硫酸具强氧化性' },
  { formula: 'HNO3', nameZh: '硝酸', category: 'acid', phase: 'aq', deltaHf: -207.4, color: '#f4f3ea', solutionColor: null, ions: { cation: 'H+', anion: 'NO3-' }, strength: 'strong', oxidizingAcid: true, starter: true, noteZh: '强氧化性酸，可溶铜银汞' },
  { formula: 'HF', nameZh: '氢氟酸', category: 'acid', phase: 'aq', deltaHf: -332.6, color: '#eef4fa', solutionColor: null, ions: { cation: 'H+', anion: 'F-' }, strength: 'weak', noteZh: '弱酸，可腐蚀SiO2' },
  { formula: 'HBr', nameZh: '氢溴酸', category: 'acid', phase: 'aq', deltaHf: -121.6, color: '#f2ece6', solutionColor: null, ions: { cation: 'H+', anion: 'Br-' }, strength: 'strong' },
  { formula: 'HI', nameZh: '氢碘酸', category: 'acid', phase: 'aq', deltaHf: -55.2, color: '#f2eee6', solutionColor: null, ions: { cation: 'H+', anion: 'I-' }, strength: 'strong' },
  { formula: 'HClO', nameZh: '次氯酸', category: 'acid', phase: 'aq', deltaHf: -120.9, color: '#eff6e8', solutionColor: null, ions: { cation: 'H+', anion: 'ClO-' }, strength: 'weak', noteZh: '弱酸，具强氧化漂白性' },
  { formula: 'H3PO4', nameZh: '磷酸', category: 'acid', phase: 'aq', deltaHf: -1277.4, color: '#eef4fa', solutionColor: null, ions: { cation: 'H+', anion: 'PO4^3-' }, strength: 'weak' },
  { formula: 'H2CO3', nameZh: '碳酸', category: 'acid', phase: 'aq', deltaHf: -699.7, color: '#eef4fa', solutionColor: null, ions: { cation: 'H+', anion: 'CO3^2-' }, strength: 'weak', thermalProducts: { products: ['H2O', 'CO2'], minTempC: 35, activationEnergy: 28, noteZh: '不稳定，受热分解为水与二氧化碳' } },
  { formula: 'H2SO3', nameZh: '亚硫酸', category: 'acid', phase: 'aq', deltaHf: -608.8, color: '#eef4fa', solutionColor: null, ions: { cation: 'H+', anion: 'SO3^2-' }, strength: 'weak', thermalProducts: { products: ['H2O', 'SO2'], minTempC: 40, activationEnergy: 32, noteZh: '受热分解为水与二氧化硫' } },
  { formula: 'H2S', nameZh: '硫化氢', category: 'acid', phase: 'g', deltaHf: -20.6, color: '#e6efe9', solutionColor: null, ions: { cation: 'H+', anion: 'S^2-' }, strength: 'weak', noteZh: '弱酸气体，具强还原性' },
  { formula: 'H2SiO3', nameZh: '硅酸', category: 'acid', phase: 's', deltaHf: -1188.7, color: '#f3f6f9', solutionColor: null, solubility: 'insoluble', ions: { cation: 'H+', anion: 'SiO3^2-' }, strength: 'weak', thermalProducts: { products: ['SiO2', 'H2O'], minTempC: 85, activationEnergy: 58, noteZh: '硅酸受热脱水生成二氧化硅' } },
  { formula: 'H3BO3', nameZh: '硼酸', category: 'acid', phase: 's', deltaHf: -1094.3, color: '#f6f8fa', solutionColor: null, strength: 'weak' },
  { formula: 'HAuCl4', nameZh: '氯金酸', category: 'acid', phase: 'aq', deltaHf: -322.2, color: '#e8b931', solutionColor: '#f4d36c', ions: { cation: 'H+', anion: 'AuCl4-' }, strength: 'strong', noteZh: '金溶于王水的产物' },

  // ======================== BASES ========================
  { formula: 'NaOH', nameZh: '氢氧化钠', category: 'base', phase: 'aq', deltaHf: -470.1, color: '#f0f5fa', solutionColor: null, ions: { cation: 'Na+', anion: 'OH-' }, strength: 'strong', starter: true, noteZh: '强碱，可与两性金属/氧化物反应' },
  { formula: 'KOH', nameZh: '氢氧化钾', category: 'base', phase: 'aq', deltaHf: -482.4, color: '#f0f5fa', solutionColor: null, ions: { cation: 'K+', anion: 'OH-' }, strength: 'strong' },
  { formula: 'LiOH', nameZh: '氢氧化锂', category: 'base', phase: 'aq', deltaHf: -508.5, color: '#f0f5fa', solutionColor: null, ions: { cation: 'Li+', anion: 'OH-' }, strength: 'strong' },
  { formula: 'Ca(OH)2', nameZh: '氢氧化钙', category: 'base', phase: 'aq', deltaHf: -1002.8, color: '#f1f5f8', solutionColor: null, solubility: 'slightly', ions: { cation: 'Ca2+', anion: 'OH-' }, strength: 'strong', noteZh: '澄清石灰水，检测CO2' },
  { formula: 'Ba(OH)2', nameZh: '氢氧化钡', category: 'base', phase: 'aq', deltaHf: -997.6, color: '#f0f5fa', solutionColor: null, ions: { cation: 'Ba2+', anion: 'OH-' }, strength: 'strong' },
  { formula: 'NH3', nameZh: '氨气', category: 'base', phase: 'g', deltaHf: -45.9, color: '#e8f1f9', solutionColor: null, strength: 'weak', ions: { cation: 'NH4+', anion: 'OH-' }, noteZh: '极易溶于水呈弱碱性' },
  { formula: 'Mg(OH)2', nameZh: '氢氧化镁', category: 'base', phase: 's', deltaHf: -924.5, color: '#f4f7fa', solutionColor: null, solubility: 'insoluble', ions: { cation: 'Mg2+', anion: 'OH-' }, strength: 'weak', thermalProducts: { products: ['MgO', 'H2O'], minTempC: 90, activationEnergy: 64, noteZh: '受热分解生成氧化镁与水' } },
  { formula: 'Al(OH)3', nameZh: '氢氧化铝', category: 'base', phase: 's', deltaHf: -1276.0, color: '#f5f8fb', solutionColor: null, solubility: 'insoluble', ions: { cation: 'Al3+', anion: 'OH-' }, strength: 'weak', amphoteric: true, thermalProducts: { products: ['Al2O3', 'H2O'], minTempC: 85, activationEnergy: 56, noteZh: '两性氢氧化物，受热分解为Al2O3' } },
  { formula: 'Zn(OH)2', nameZh: '氢氧化锌', category: 'base', phase: 's', deltaHf: -641.9, color: '#f5f7fa', solutionColor: null, solubility: 'insoluble', ions: { cation: 'Zn2+', anion: 'OH-' }, strength: 'weak', amphoteric: true, thermalProducts: { products: ['ZnO', 'H2O'], minTempC: 75, activationEnergy: 48, noteZh: '两性氢氧化物，受热分解为ZnO' } },
  { formula: 'Be(OH)2', nameZh: '氢氧化铍', category: 'base', phase: 's', deltaHf: -902.5, color: '#f4f6f9', solutionColor: null, solubility: 'insoluble', ions: { cation: 'Be2+', anion: 'OH-' }, strength: 'weak', amphoteric: true },
  { formula: 'Cu(OH)2', nameZh: '氢氧化铜', category: 'base', phase: 's', deltaHf: -449.8, color: '#2ea3e0', solutionColor: null, solubility: 'insoluble', ions: { cation: 'Cu2+', anion: 'OH-' }, strength: 'weak', thermalProducts: { products: ['CuO', 'H2O'], minTempC: 65, activationEnergy: 42, noteZh: '蓝色絮状沉淀，受热易分解为黑色CuO' } },
  { formula: 'Fe(OH)2', nameZh: '氢氧化亚铁', category: 'base', phase: 's', deltaHf: -569.0, color: '#c9dfd0', solutionColor: null, solubility: 'insoluble', ions: { cation: 'Fe2+', anion: 'OH-' }, strength: 'weak', noteZh: '白色沉淀，空气中易氧化为Fe(OH)3' },
  { formula: 'Fe(OH)3', nameZh: '氢氧化铁', category: 'base', phase: 's', deltaHf: -823.0, color: '#a64329', solutionColor: null, solubility: 'insoluble', ions: { cation: 'Fe3+', anion: 'OH-' }, strength: 'weak', thermalProducts: { products: ['Fe2O3', 'H2O'], minTempC: 78, activationEnergy: 52, noteZh: '红褐色沉淀，受热分解生成氧化铁' } },
  { formula: 'Pb(OH)2', nameZh: '氢氧化铅', category: 'base', phase: 's', deltaHf: -515.9, color: '#f2f5f8', solutionColor: null, solubility: 'insoluble', ions: { cation: 'Pb2+', anion: 'OH-' }, strength: 'weak', amphoteric: true, thermalProducts: { products: ['PbO', 'H2O'], minTempC: 80, activationEnergy: 50, noteZh: '两性氢氧化物，受热脱水为PbO' } },

  // ======================== OXIDES & PEROXIDES & HYDRIDES ========================
  { formula: 'Na2O', nameZh: '氧化钠', category: 'oxide_basic', phase: 's', deltaHf: -414.2, color: '#f1f4f7', solutionColor: null, defaultCation: 'Na+' },
  { formula: 'K2O', nameZh: '氧化钾', category: 'oxide_basic', phase: 's', deltaHf: -361.5, color: '#eceef1', solutionColor: null, defaultCation: 'K+' },
  { formula: 'Li2O', nameZh: '氧化锂', category: 'oxide_basic', phase: 's', deltaHf: -597.9, color: '#f4f6f8', solutionColor: null, defaultCation: 'Li+' },
  { formula: 'CaO', nameZh: '氧化钙', category: 'oxide_basic', phase: 's', deltaHf: -634.9, color: '#f2f3f0', solutionColor: null, defaultCation: 'Ca2+', noteZh: '生石灰，遇水强烈放热' },
  { formula: 'BaO', nameZh: '氧化钡', category: 'oxide_basic', phase: 's', deltaHf: -548.0, color: '#ecefe9', solutionColor: null, defaultCation: 'Ba2+' },
  { formula: 'MgO', nameZh: '氧化镁', category: 'oxide_basic', phase: 's', deltaHf: -601.6, color: '#f6f8fa', solutionColor: null, defaultCation: 'Mg2+' },
  { formula: 'CuO', nameZh: '氧化铜', category: 'oxide_basic', phase: 's', deltaHf: -157.3, color: '#2b2e34', solutionColor: null, defaultCation: 'Cu2+' },
  { formula: 'FeO', nameZh: '氧化亚铁', category: 'oxide_basic', phase: 's', deltaHf: -272.0, color: '#3b3f44', solutionColor: null, defaultCation: 'Fe2+' },
  { formula: 'Fe2O3', nameZh: '氧化铁', category: 'oxide_basic', phase: 's', deltaHf: -824.2, color: '#9c3a25', solutionColor: null, defaultCation: 'Fe3+' },
  { formula: 'Fe3O4', nameZh: '四氧化三铁', category: 'oxide_basic', phase: 's', deltaHf: -1118.4, color: '#292d34', solutionColor: null, defaultCation: 'Fe2+' },
  { formula: 'PbO', nameZh: '氧化铅', category: 'oxide_amphoteric', phase: 's', deltaHf: -217.3, color: '#dfbe64', solutionColor: null, amphoteric: true, defaultCation: 'Pb2+' },
  { formula: 'Al2O3', nameZh: '氧化铝', category: 'oxide_amphoteric', phase: 's', deltaHf: -1675.7, color: '#f4f6f9', solutionColor: null, amphoteric: true, defaultCation: 'Al3+' },
  { formula: 'ZnO', nameZh: '氧化锌', category: 'oxide_amphoteric', phase: 's', deltaHf: -350.5, color: '#f5f6f3', solutionColor: null, amphoteric: true, defaultCation: 'Zn2+' },
  { formula: 'BeO', nameZh: '氧化铍', category: 'oxide_amphoteric', phase: 's', deltaHf: -609.4, color: '#f4f6f8', solutionColor: null, amphoteric: true, defaultCation: 'Be2+' },
  { formula: 'HgO', nameZh: '氧化汞', category: 'oxide_basic', phase: 's', deltaHf: -90.8, color: '#d4492d', solutionColor: null, defaultCation: 'Hg2+', thermalProducts: { products: ['Hg', 'O2'], minTempC: 85, activationEnergy: 58, noteZh: '拉瓦锡经典实验：受热分解为液态汞与氧气' } },
  { formula: 'Ag2O', nameZh: '氧化银', category: 'oxide_basic', phase: 's', deltaHf: -31.1, color: '#50423b', solutionColor: null, defaultCation: 'Ag+', thermalProducts: { products: ['Ag', 'O2'], minTempC: 80, activationEnergy: 54, noteZh: '受热分解生成金属银与氧气' } },
  { formula: 'MnO2', nameZh: '二氧化锰', category: 'oxide_neutral', phase: 's', deltaHf: -520.0, color: '#2b2d31', solutionColor: null, starter: true, noteZh: '催化剂与氧化剂，可催化H2O2/KClO3分解' },
  { formula: 'CO', nameZh: '一氧化碳', category: 'oxide_neutral', phase: 'g', deltaHf: -110.5, color: '#e6eff6', solutionColor: null, noteZh: '可燃还原性气体' },
  { formula: 'NO', nameZh: '一氧化氮', category: 'oxide_neutral', phase: 'g', deltaHf: 91.3, color: '#e6eff6', solutionColor: null, noteZh: '遇氧气迅速氧化为红棕色NO2' },
  { formula: 'CO2', nameZh: '二氧化碳', category: 'oxide_acidic', phase: 'g', deltaHf: -393.5, color: '#e8f1f8', solutionColor: null, defaultAnion: 'CO3^2-' },
  { formula: 'SO2', nameZh: '二氧化硫', category: 'oxide_acidic', phase: 'g', deltaHf: -296.8, color: '#e8f1f4', solutionColor: null, defaultAnion: 'SO3^2-' },
  { formula: 'SO3', nameZh: '三氧化硫', category: 'oxide_acidic', phase: 'g', deltaHf: -395.7, color: '#eef2f6', solutionColor: null, defaultAnion: 'SO4^2-' },
  { formula: 'NO2', nameZh: '二氧化氮', category: 'oxide_acidic', phase: 'g', deltaHf: 33.2, color: '#b85028', solutionColor: null, noteZh: '红棕色刺激性气体' },
  { formula: 'P2O5', nameZh: '五氧化二磷', category: 'oxide_acidic', phase: 's', deltaHf: -1505.0, color: '#f4f7fa', solutionColor: null, defaultAnion: 'PO4^3-' },
  { formula: 'SiO2', nameZh: '二氧化硅', category: 'oxide_acidic', phase: 's', deltaHf: -910.7, color: '#eceff3', solutionColor: null, defaultAnion: 'SiO3^2-' },
  { formula: 'B2O3', nameZh: '氧化硼', category: 'oxide_acidic', phase: 's', deltaHf: -1273.5, color: '#f2f5f8', solutionColor: null },
  { formula: 'H2O2', nameZh: '过氧化氢', category: 'peroxide', phase: 'aq', deltaHf: -191.2, color: '#e8f4fc', solutionColor: null, starter: true, thermalProducts: { products: ['H2O', 'O2'], minTempC: 65, activationEnergy: 48, catalyst: 'MnO2', noteZh: 'MnO2可显著降低活化能，快速放出氧气' } },
  { formula: 'Na2O2', nameZh: '过氧化钠', category: 'peroxide', phase: 's', deltaHf: -510.9, color: '#f1e49e', solutionColor: null, noteZh: '淡黄色固体，与水或CO2放O2' },
  { formula: 'NaH', nameZh: '氢化钠', category: 'hydride', phase: 's', deltaHf: -56.3, color: '#f0f2f5', solutionColor: null },
  { formula: 'CaH2', nameZh: '氢化钙', category: 'hydride', phase: 's', deltaHf: -181.5, color: '#eef0f2', solutionColor: null },

  // ======================== KEY SALTS & HALIDES ========================
  { formula: 'NaCl', nameZh: '氯化钠', category: 'salt', phase: 'aq', deltaHf: -407.3, color: '#f5f8fb', solutionColor: null, ions: { cation: 'Na+', anion: 'Cl-' }, solubility: 'soluble' },
  { formula: 'KCl', nameZh: '氯化钾', category: 'salt', phase: 'aq', deltaHf: -419.5, color: '#f5f8fb', solutionColor: null, ions: { cation: 'K+', anion: 'Cl-' }, solubility: 'soluble' },
  { formula: 'KClO3', nameZh: '氯酸钾', category: 'salt', phase: 's', deltaHf: -397.7, color: '#f5f7fa', solutionColor: null, ions: { cation: 'K+', anion: 'ClO3-' }, solubility: 'soluble', thermalProducts: { products: ['KCl', 'O2'], minTempC: 90, activationEnergy: 72, catalyst: 'MnO2', noteZh: '实验室制氧反应，MnO2催化可大幅加速' } },
  { formula: 'NaClO', nameZh: '次氯酸钠', category: 'salt', phase: 'aq', deltaHf: -347.2, color: '#f0f7ec', solutionColor: null, ions: { cation: 'Na+', anion: 'ClO-' }, solubility: 'soluble' },
  { formula: 'CuSO4', nameZh: '硫酸铜', category: 'salt', phase: 'aq', deltaHf: -844.5, color: '#3b9be8', solutionColor: '#5cb0f2', ions: { cation: 'Cu2+', anion: 'SO4^2-' }, solubility: 'soluble', starter: true, noteZh: '特征天蓝色溶液' },
  { formula: 'AgNO3', nameZh: '硝酸银', category: 'salt', phase: 'aq', deltaHf: -101.8, color: '#f2f5f9', solutionColor: null, ions: { cation: 'Ag+', anion: 'NO3-' }, solubility: 'soluble', starter: true, thermalProducts: { products: ['Ag', 'NO2', 'O2'], minTempC: 95, activationEnergy: 68, noteZh: '受热分解产生银、二氧化氮与氧气' } },
  { formula: 'Na2CO3', nameZh: '碳酸钠', category: 'salt', phase: 'aq', deltaHf: -1130.7, color: '#f5f8fb', solutionColor: null, ions: { cation: 'Na+', anion: 'CO3^2-' }, solubility: 'soluble', starter: true },
  { formula: 'NaHCO3', nameZh: '碳酸氢钠', category: 'salt', phase: 's', deltaHf: -950.8, color: '#f5f8fb', solutionColor: null, ions: { cation: 'Na+', anion: 'HCO3-' }, solubility: 'soluble', thermalProducts: { products: ['Na2CO3', 'H2O', 'CO2'], minTempC: 60, activationEnergy: 44, noteZh: '小苏打，受热分解放出CO2' } },
  { formula: 'CaCO3', nameZh: '碳酸钙', category: 'salt', phase: 's', deltaHf: -1206.9, color: '#f2f4f6', solutionColor: null, ions: { cation: 'Ca2+', anion: 'CO3^2-' }, solubility: 'insoluble', thermalProducts: { products: ['CaO', 'CO2'], minTempC: 95, activationEnergy: 78, noteZh: '石灰石煅烧生成生石灰和CO2' } },
  { formula: 'BaCO3', nameZh: '碳酸钡', category: 'salt', phase: 's', deltaHf: -1216.3, color: '#f2f4f6', solutionColor: null, ions: { cation: 'Ba2+', anion: 'CO3^2-' }, solubility: 'insoluble', thermalProducts: { products: ['BaO', 'CO2'], minTempC: 95, activationEnergy: 80, noteZh: '高温分解为氧化钡和CO2' } },
  { formula: 'BaCl2', nameZh: '氯化钡', category: 'salt', phase: 'aq', deltaHf: -872.0, color: '#f2f5f9', solutionColor: null, ions: { cation: 'Ba2+', anion: 'Cl-' }, solubility: 'soluble', starter: true, noteZh: '检验硫酸根离子常用试剂' },
  { formula: 'Pb(NO3)2', nameZh: '硝酸铅', category: 'salt', phase: 'aq', deltaHf: -416.5, color: '#f2f5f9', solutionColor: null, ions: { cation: 'Pb2+', anion: 'NO3-' }, solubility: 'soluble', noteZh: '遇碘离子生成金黄色PbI2结晶' },
  { formula: 'KI', nameZh: '碘化钾', category: 'salt', phase: 'aq', deltaHf: -307.6, color: '#f4f7fb', solutionColor: null, ions: { cation: 'K+', anion: 'I-' }, solubility: 'soluble', starter: true, noteZh: '强还原性碘离子源' },
  { formula: 'KBr', nameZh: '溴化钾', category: 'salt', phase: 'aq', deltaHf: -374.0, color: '#f4f7fb', solutionColor: null, ions: { cation: 'K+', anion: 'Br-' }, solubility: 'soluble' },
  { formula: 'KMnO4', nameZh: '高锰酸钾', category: 'salt', phase: 'aq', deltaHf: -793.8, color: '#7c2b9e', solutionColor: '#9c4cc0', ions: { cation: 'K+', anion: 'MnO4-' }, solubility: 'soluble', starter: true, thermalProducts: { products: ['K2MnO4', 'MnO2', 'O2'], minTempC: 85, activationEnergy: 58, noteZh: '实验室加热高锰酸钾制氧气' } },
  { formula: 'K2MnO4', nameZh: '锰酸钾', category: 'salt', phase: 's', deltaHf: -1157.8, color: '#1b7a58', solutionColor: '#2ea078', ions: { cation: 'K+', anion: 'MnO4^2-' }, solubility: 'soluble' },
  { formula: 'FeCl2', nameZh: '氯化亚铁', category: 'salt', phase: 'aq', deltaHf: -423.5, color: '#9cd4ae', solutionColor: '#a8dbb8', ions: { cation: 'Fe2+', anion: 'Cl-' }, solubility: 'soluble' },
  { formula: 'FeCl3', nameZh: '氯化铁', category: 'salt', phase: 'aq', deltaHf: -550.1, color: '#c88d3a', solutionColor: '#d9a452', ions: { cation: 'Fe3+', anion: 'Cl-' }, solubility: 'soluble' },
  { formula: 'FeSO4', nameZh: '硫酸亚铁', category: 'salt', phase: 'aq', deltaHf: -998.4, color: '#9cd4ae', solutionColor: '#b0dfc0', ions: { cation: 'Fe2+', anion: 'SO4^2-' }, solubility: 'soluble' },
  { formula: 'NH4Cl', nameZh: '氯化铵', category: 'salt', phase: 's', deltaHf: -314.4, color: '#f4f6f9', solutionColor: null, ions: { cation: 'NH4+', anion: 'Cl-' }, solubility: 'soluble', thermalProducts: { products: ['NH3', 'HCl'], minTempC: 85, activationEnergy: 55, noteZh: '受热分解生成氨气与氯化氢' } },
  { formula: 'Na2SiO3', nameZh: '硅酸钠', category: 'salt', phase: 'aq', deltaHf: -1600.2, color: '#f0f4f8', solutionColor: null, ions: { cation: 'Na+', anion: 'SiO3^2-' }, solubility: 'soluble' },
  { formula: 'CaSiO3', nameZh: '硅酸钙', category: 'salt', phase: 's', deltaHf: -1634.9, color: '#eef2f5', solutionColor: null, ions: { cation: 'Ca2+', anion: 'SiO3^2-' }, solubility: 'insoluble' },
  { formula: 'NaAlO2', nameZh: '偏铝酸钠', category: 'salt', phase: 'aq', deltaHf: -1166.1, color: '#f2f5f9', solutionColor: null, ions: { cation: 'Na+', anion: 'AlO2-' }, solubility: 'soluble' },
  { formula: 'KAlO2', nameZh: '偏铝酸钾', category: 'salt', phase: 'aq', deltaHf: -1178.4, color: '#f2f5f9', solutionColor: null, ions: { cation: 'K+', anion: 'AlO2-' }, solubility: 'soluble' },
  { formula: 'Na2ZnO2', nameZh: '偏锌酸钠', category: 'salt', phase: 'aq', deltaHf: -1100.2, color: '#f2f5f9', solutionColor: null, ions: { cation: 'Na+', anion: 'ZnO2^2-' }, solubility: 'soluble' },
  { formula: 'K2ZnO2', nameZh: '偏锌酸钾', category: 'salt', phase: 'aq', deltaHf: -1124.8, color: '#f2f5f9', solutionColor: null, ions: { cation: 'K+', anion: 'ZnO2^2-' }, solubility: 'soluble' },
  { formula: 'AgCl', nameZh: '氯化银', category: 'salt', phase: 's', deltaHf: -127.0, color: '#f5f8fb', solutionColor: null, ions: { cation: 'Ag+', anion: 'Cl-' }, solubility: 'insoluble' },
  { formula: 'AgBr', nameZh: '溴化银', category: 'salt', phase: 's', deltaHf: -100.4, color: '#f0e7b0', solutionColor: null, ions: { cation: 'Ag+', anion: 'Br-' }, solubility: 'insoluble' },
  { formula: 'AgI', nameZh: '碘化银', category: 'salt', phase: 's', deltaHf: -61.8, color: '#e6d36a', solutionColor: null, ions: { cation: 'Ag+', anion: 'I-' }, solubility: 'insoluble' },
  { formula: 'BaSO4', nameZh: '硫酸钡', category: 'salt', phase: 's', deltaHf: -1473.2, color: '#f6f8fa', solutionColor: null, ions: { cation: 'Ba2+', anion: 'SO4^2-' }, solubility: 'insoluble' },
  { formula: 'PbI2', nameZh: '碘化铅', category: 'salt', phase: 's', deltaHf: -175.5, color: '#e8b517', solutionColor: null, ions: { cation: 'Pb2+', anion: 'I-' }, solubility: 'insoluble', noteZh: '经典“黄金雨”金黄色沉淀' },
  { formula: 'HgI2', nameZh: '碘化汞', category: 'salt', phase: 's', deltaHf: -105.4, color: '#d9382c', solutionColor: null, ions: { cation: 'Hg2+', anion: 'I-' }, solubility: 'insoluble' },
  { formula: 'PbSO4', nameZh: '硫酸铅', category: 'salt', phase: 's', deltaHf: -919.9, color: '#f4f7fa', solutionColor: null, ions: { cation: 'Pb2+', anion: 'SO4^2-' }, solubility: 'insoluble' },
  { formula: 'Na2SO4', nameZh: '硫酸钠', category: 'salt', phase: 'aq', deltaHf: -1389.5, color: '#f4f7fa', solutionColor: null, ions: { cation: 'Na+', anion: 'SO4^2-' }, solubility: 'soluble' },
  { formula: 'K2SO4', nameZh: '硫酸钾', category: 'salt', phase: 'aq', deltaHf: -1414.1, color: '#f4f7fa', solutionColor: null, ions: { cation: 'K+', anion: 'SO4^2-' }, solubility: 'soluble' },
  { formula: 'AuCl3', nameZh: '氯化金', category: 'salt', phase: 's', deltaHf: -117.6, color: '#e8b533', solutionColor: '#f2cc60', ions: { cation: 'Au3+', anion: 'Cl-' }, solubility: 'soluble' },
  { formula: 'PtCl4', nameZh: '氯化铂', category: 'salt', phase: 's', deltaHf: -231.8, color: '#c48332', solutionColor: '#dca658', ions: { cation: 'Pt4+', anion: 'Cl-' }, solubility: 'soluble' },
  { formula: 'PCl3', nameZh: '三氯化磷', category: 'nonmetal', phase: 'l', deltaHf: -319.7, color: '#eef4fa', solutionColor: null },
  { formula: 'PCl5', nameZh: '五氯化磷', category: 'nonmetal', phase: 's', deltaHf: -443.5, color: '#f0f0da', solutionColor: null },
  { formula: 'SF6', nameZh: '六氟化硫', category: 'nonmetal', phase: 'g', deltaHf: -1220.5, color: '#e8f1fa', solutionColor: null },
  { formula: 'SiF4', nameZh: '四氟化硅', category: 'nonmetal', phase: 'g', deltaHf: -1615.0, color: '#e8f1fa', solutionColor: null },
  { formula: 'FeS', nameZh: '硫化亚铁', category: 'salt', phase: 's', deltaHf: -100.0, color: '#272b30', solutionColor: null, ions: { cation: 'Fe2+', anion: 'S^2-' }, solubility: 'insoluble' },
  { formula: 'CuS', nameZh: '硫化铜', category: 'salt', phase: 's', deltaHf: -53.1, color: '#1e2228', solutionColor: null, ions: { cation: 'Cu2+', anion: 'S^2-' }, solubility: 'insoluble' },
  { formula: 'Cu2S', nameZh: '硫化亚铜', category: 'salt', phase: 's', deltaHf: -79.5, color: '#24272d', solutionColor: null },
  { formula: 'HgS', nameZh: '硫化汞', category: 'salt', phase: 's', deltaHf: -58.2, color: '#b83227', solutionColor: null, ions: { cation: 'Hg2+', anion: 'S^2-' }, solubility: 'insoluble' },
  { formula: 'ZnS', nameZh: '硫化锌', category: 'salt', phase: 's', deltaHf: -206.0, color: '#f1f3f5', solutionColor: null, ions: { cation: 'Zn2+', anion: 'S^2-' }, solubility: 'insoluble' },
  { formula: 'PbS', nameZh: '硫化铅', category: 'salt', phase: 's', deltaHf: -100.4, color: '#20242a', solutionColor: null, ions: { cation: 'Pb2+', anion: 'S^2-' }, solubility: 'insoluble' },
  { formula: 'Na2S', nameZh: '硫化钠', category: 'salt', phase: 'aq', deltaHf: -447.1, color: '#f0efe2', solutionColor: null, ions: { cation: 'Na+', anion: 'S^2-' }, solubility: 'soluble' },
  { formula: 'Na2SO3', nameZh: '亚硫酸钠', category: 'salt', phase: 'aq', deltaHf: -1115.7, color: '#f4f7fa', solutionColor: null, ions: { cation: 'Na+', anion: 'SO3^2-' }, solubility: 'soluble' },
  { formula: 'CaF2', nameZh: '氟化钙', category: 'salt', phase: 's', deltaHf: -1228.0, color: '#f2f6f9', solutionColor: null, ions: { cation: 'Ca2+', anion: 'F-' }, solubility: 'insoluble' },
  { formula: 'Ca(HCO3)2', nameZh: '碳酸氢钙', category: 'salt', phase: 'aq', deltaHf: -1926.8, color: '#eef4fa', solutionColor: null, ions: { cation: 'Ca2+', anion: 'HCO3-' }, solubility: 'soluble' },
  { formula: 'Na2BeO2', nameZh: '偏铍酸钠', category: 'salt', phase: 'aq', deltaHf: -1120.0, color: '#f2f5f9', solutionColor: null },
];

export const SPECIES: Record<string, SpeciesDef> = {};
for (const s of RAW_SPECIES) {
  SPECIES[s.formula] = s;
}

const ANION_ZH: Record<IonId, string> = {
  'H+': '氢', 'Li+': '锂', 'Na+': '钠', 'K+': '钾', 'NH4+': '铵',
  'Be2+': '铍', 'Mg2+': '镁', 'Ca2+': '钙', 'Ba2+': '钡',
  'Al3+': '铝', 'Mn2+': '锰', 'Fe2+': '亚铁', 'Fe3+': '铁', 'Cu2+': '铜',
  'Zn2+': '锌', 'Ag+': '银', 'Hg2+': '汞', 'Pb2+': '铅', 'Au3+': '金', 'Pt4+': '铂',
  'OH-': '氢氧化', 'F-': '氟化', 'Cl-': '氯化', 'Br-': '溴化', 'I-': '碘化',
  'NO3-': '硝酸', 'ClO-': '次氯酸', 'ClO3-': '氯酸',
  'SO4^2-': '硫酸', 'SO3^2-': '亚硫酸', 'CO3^2-': '碳酸', 'HCO3-': '碳酸氢',
  'S^2-': '硫化', 'SiO3^2-': '硅酸', 'PO4^3-': '磷酸',
  'AlO2-': '偏铝酸', 'ZnO2^2-': '偏锌酸', 'MnO4-': '高锰酸', 'MnO4^2-': '锰酸', 'AuCl4-': '氯金酸',
};

/**
 * Retrieve a registered species OR dynamically synthesize an ionic compound from cation + anion
 * so the chemistry logic engine is never constrained to a fixed static equation list.
 */
export function ensureIonicSpecies(cation: IonId, anion: IonId): SpeciesDef {
  const built = buildIonicFormula(cation, anion);
  if (SPECIES[built.formula]) return SPECIES[built.formula];

  const sol = getSolubility(cation, anion);
  const isBase = anion === 'OH-' && cation !== 'H+';
  const isAcid = cation === 'H+' && anion !== 'OH-';
  const cDef = IONS[cation];
  const aDef = IONS[anion];
  const phase: Phase =
    built.formula === 'H2O'
      ? 'l'
      : sol === 'insoluble'
        ? 's'
        : 'aq';
  const precipColor = sol === 'insoluble' || sol === 'slightly'
    ? getPrecipitateColor(cation, anion)
    : '#f4f7fb';
  const solColor = sol !== 'insoluble' ? cDef.color ?? aDef.color : null;

  const nameZh = isBase
    ? `氢氧化${ANION_ZH[cation]}`
    : isAcid
      ? `${ANION_ZH[anion]}酸`
      : `${ANION_ZH[anion]}${ANION_ZH[cation]}`;

  const created: SpeciesDef = {
    formula: built.formula,
    nameZh,
    category: isBase ? 'base' : isAcid ? 'acid' : 'salt',
    phase,
    deltaHf: built.deltaHfAq,
    color: phase === 's' ? precipColor : (solColor ?? '#f2f6fa'),
    solutionColor: solColor,
    ions: { cation, anion },
    solubility: sol === 'double_hydrolysis' ? 'insoluble' : sol,
    strength: isBase
      ? cation === 'Na+' || cation === 'K+' || cation === 'Li+' || cation === 'Ba2+' || cation === 'Ca2+'
        ? 'strong'
        : 'weak'
      : isAcid
        ? anion === 'Cl-' || anion === 'Br-' || anion === 'I-' || anion === 'NO3-' || anion === 'SO4^2-'
          ? 'strong'
          : 'weak'
        : undefined,
  };
  SPECIES[built.formula] = created;
  return created;
}

export function getSpecies(formula: string): SpeciesDef | undefined {
  return SPECIES[formula];
}

export function getDeltaHf(formula: string): number {
  const s = SPECIES[formula];
  if (s) return s.deltaHf;
  // Estimate fallback for dynamically generated binary compounds by atoms
  const atoms = parseFormula(formula);
  if (Object.keys(atoms).length === 1) return 0;
  return -200;
}

export function getStarterFormulas(): string[] {
  return RAW_SPECIES.filter((s) => s.starter).map((s) => s.formula);
}

export function getAllRegisteredSpecies(): SpeciesDef[] {
  return Object.values(SPECIES);
}

export function getSpeciesElements(formula: string): string[] {
  return Object.keys(parseFormula(formula)).filter((el) => Boolean(ELEMENTS[el]));
}

/** Pre-register a few extra ionic salts players may explore directly from the Element Library */
export function registerLibrarySamples(): void {
  ensureIonicSpecies('Mg2+', 'Cl-');
  ensureIonicSpecies('Al3+', 'Cl-');
  ensureIonicSpecies('Zn2+', 'SO4^2-');
  ensureIonicSpecies('Cu2+', 'Cl-');
  ensureIonicSpecies('Na+', 'Br-');
  ensureIonicSpecies('Na+', 'I-');
  ensureIonicSpecies('Ca2+', 'Cl-');
  ensureIonicSpecies('Fe3+', 'SO4^2-');
  ensureIonicSpecies('Hg2+', 'NO3-');
  ensureIonicSpecies('Zn2+', 'NO3-');
  ensureIonicSpecies('Mg2+', 'SO4^2-');
  ensureIonicSpecies('Al3+', 'SO4^2-');
  ensureIonicSpecies('Ba2+', 'NO3-');
  ensureIonicSpecies('K+', 'NO3-');
  ensureIonicSpecies('Pb2+', 'Cl-');
  ensureIonicSpecies('Na+', 'F-');
  ensureIonicSpecies('Ca2+', 'SO4^2-');
  ensureIonicSpecies('K+', 'CO3^2-');
  ensureIonicSpecies('Fe2+', 'NO3-');
  ensureIonicSpecies('Cu2+', 'NO3-');
}
registerLibrarySamples();
