
export enum StyleCore {
  REAL_PHOTOGRAPHY = 'REAL_PHOTOGRAPHY',
  AMAZON_COMMERCIAL = 'AMAZON_COMMERCIAL'
}

export enum SceneMode {
  HANGING = 'HANGING',
  PLACEMENT = 'PLACEMENT',
  HOME = 'HOME',
  OUTDOOR = 'OUTDOOR',
  HUMAN = 'HUMAN',
  EXPERIENCE = 'EXPERIENCE',
  CINEMA = 'CINEMA',
  CUSTOM = 'CUSTOM'
}

export enum ProductSKU {
  WHITE_TEA = 'WHITE_TEA',
  LAVENDER = 'LAVENDER',
  OSMANTHUS = 'OSMANTHUS'
}

export enum ReferenceMode {
  LIGHTING = 'LIGHTING',
  COMPOSITION = 'COMPOSITION'
}

export enum ReferenceRole {
  MASTER = 'MASTER',
  SECONDARY1 = 'SECONDARY1',
  SECONDARY2 = 'SECONDARY2',
  DETAIL = 'DETAIL',
  STYLE = 'STYLE'
}

export enum GenerationMode {
  WHITE_BG = 'WHITE_BG',
  SCENE_RENDER = 'SCENE_RENDER'
}

export enum TargetAngle {
  FRONT = 'FRONT',
  LEFT_45 = 'LEFT_45',
  RIGHT_45 = 'RIGHT_45',
  LEFT_SIDE = 'LEFT_SIDE',
  RIGHT_SIDE = 'RIGHT_SIDE',
  TOP_VIEW = 'TOP_VIEW',
  BOTTOM_VIEW = 'BOTTOM_VIEW',
  CUSTOM = 'CUSTOM'
}

export enum RefineType {
  STYLE_REFINE = 'STYLE_REFINE',
  STRUCTURE_REFINE = 'STRUCTURE_REFINE'
}

export enum LocalEditRegion {
  BACKGROUND = 'background',
  TOP_ASSEMBLY = 'top_assembly',
  CAP_LOGO = 'cap_logo',
  GLASS_LIQUID = 'glass_liquid',
  NONE = 'none'
}

export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';

export interface ReferenceSet {
  masterReference?: string;
  secondaryReferences: string[];
  detailReference?: string;
  styleReference?: string;
}

export interface GenerationConfig {
  referenceSet: ReferenceSet;
  refMode: ReferenceMode;
  sku: ProductSKU;
  style: StyleCore;
  scene: SceneMode;
  mode: GenerationMode;
  targetAngle: TargetAngle;
  customAngle?: string;
  prompt: string;
  ratio: AspectRatio;
  candidateCount: number;
}

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export {};
