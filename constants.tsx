
import React from 'react';
import { 
  Car, 
  Layout, 
  Home, 
  Camera, 
  User, 
  Smile, 
  Film, 
  Edit3 
} from 'lucide-react';
import { SceneMode, ProductSKU } from './types';

export const SCENE_CONFIGS = [
  { id: SceneMode.HANGING, label: '悬挂场景', subLabel: '后视镜挂绳', icon: <Car className="w-4 h-4" /> },
  { id: SceneMode.PLACEMENT, label: '摆放场景', subLabel: '中控/扶手箱', icon: <Layout className="w-4 h-4" /> },
  { id: SceneMode.HOME, label: '居家场景', subLabel: '极简文艺风', icon: <Home className="w-4 h-4" /> },
  { id: SceneMode.OUTDOOR, label: '外景模式', subLabel: '花丛/草丛/苔藓', icon: <Camera className="w-4 h-4" /> },
  { id: SceneMode.HUMAN, label: '人像场景', subLabel: '模特手持氛围', icon: <User className="w-4 h-4" /> },
  { id: SceneMode.EXPERIENCE, label: '体验场景', subLabel: '车内闻香享受', icon: <Smile className="w-4 h-4" /> },
  { id: SceneMode.CINEMA, label: '色彩场景', subLabel: '电影感青橙调', icon: <Film className="w-4 h-4" /> },
  { id: SceneMode.CUSTOM, label: '自定义', subLabel: '自由描述背景', icon: <Edit3 className="w-4 h-4" /> },
];

export const SKU_CONFIGS = [
  { id: ProductSKU.WHITE_TEA, label: '白茶 (蓝色精油)', color: 'bg-blue-500', hex: '#3b82f6' },
  { id: ProductSKU.LAVENDER, label: '薰衣草 (紫色精油)', color: 'bg-purple-500', hex: '#a855f7' },
  { id: ProductSKU.OSMANTHUS, label: '桂花 (橙色精油)', color: 'bg-orange-500', hex: '#f97316' },
];

export const RATIO_OPTIONS: { label: string; value: any }[] = [
  { label: '1:1 方形', value: '1:1' },
  { label: '16:9 横屏', value: '16:9' },
  { label: '9:16 竖屏', value: '9:16' },
  { label: '4:3 摄影', value: '4:3' },
  { label: '3:4 小红书', value: '3:4' },
];

// 核心材质物理约束 (增加纯净度规则)
export const MATERIAL_CONSTRAINTS = `
OPTICAL RULES (Strict):
1. Glass Transparency: High-end crystal glass with extreme clarity. The viewer MUST be able to see through the bottle to the blurred background. Realistic light refraction.
2. Natural Lighting: Prefer soft, diffused natural light. Avoid harsh studio highlights or high-contrast shadows. Emphasize a "serene" and "relaxed" atmosphere.
3. Essential Oil: Clear, translucent liquid. NO thick oil texture. NO internal straws, NO plastic tubes. The liquid should look like pure perfume.
4. Purity Rule: Zero digital noise, zero film grain, zero vintage filters. The image must be clean, bright, and modern.
5. Reference Fidelity: The shape and components MUST match the uploaded images exactly.
`;

export const SKU_PROMPTS = {
  [ProductSKU.WHITE_TEA]: "The liquid inside is translucent blue.",
  [ProductSKU.LAVENDER]: "The liquid inside is translucent purple.",
  [ProductSKU.OSMANTHUS]: "The liquid inside is translucent orange.",
};

export const ANGLE_OPTIONS = [
  { id: 'FRONT', label: '正视图' },
  { id: 'LEFT_45', label: '左前 45°' },
  { id: 'RIGHT_45', label: '右前 45°' },
  { id: 'LEFT_SIDE', label: '左侧视图' },
  { id: 'RIGHT_SIDE', label: '右侧视图' },
  { id: 'TOP_VIEW', label: '微俯视' },
  { id: 'BOTTOM_VIEW', label: '微仰视' },
  { id: 'CUSTOM', label: '自定义' },
];

export const PRODUCT_IDENTITY_RULES = `
PRODUCT IDENTITY RULES (DNA):
- The top white hanging buckle must keep its original shape and proportion.
- The top button geometry must remain consistent.
- The braided rope thickness must stay balanced on both sides.
- The wood cap must preserve its small chamfered edges.
- The cap must not become rounder, thicker, or shorter.
- The glass bottle silhouette must remain straight and symmetrical.
- The glass should stay naturally transparent, not overly glossy or CG-like.
- NO internal straw, NO extra components, NO missing original components.
- Preserve the exact logo placement zone on the cap.
- Preserve the original hanging logic of the product.
`;

export const WHITE_BG_RULES = `
WHITE BACKGROUND MODE RULES (CRITICAL):
- Seamless pure white background (#FFFFFF), isolated commercial packshot.
- No shadows on the background, or only a very subtle contact shadow directly under the product.
- Absolute isolation. No props, no table edges, no environment elements.
- Optimized for e-commerce catalog use.
- Accurate centered composition.
- No redesign of silhouette.
- Premium packshot lighting, clean edges.
`;

export const SCENE_RENDER_RULES = `
SCENE RENDER MODE RULES:
- Preserve mounting logic and attachment behavior.
- Natural light integration, realistic shadows.
- Environment storytelling with subtle depth of field.
- Do not redesign any part of the product.
`;
