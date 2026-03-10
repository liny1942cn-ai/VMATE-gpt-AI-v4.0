
import { GoogleGenAI } from "@google/genai";
import { 
  StyleCore, 
  SceneMode, 
  ProductSKU, 
  ReferenceMode, 
  GenerationMode, 
  TargetAngle, 
  ReferenceSet,
  RefineType,
  LocalEditRegion
} from "../types";
import { 
  MATERIAL_CONSTRAINTS, 
  SKU_PROMPTS, 
  PRODUCT_IDENTITY_RULES, 
  WHITE_BG_RULES, 
  SCENE_RENDER_RULES 
} from "../constants";

// 定义结构化的方案池
const SCENARIO_POOLS = {
  [StyleCore.REAL_PHOTOGRAPHY]: [
    { id: "R1", title: "通透自然光", base: "清晨柔和自然光，玻璃瓶身极度通透，透过香水可以看到后方朦胧的背景，光影宁静松弛。" },
    { id: "R2", title: "午后松弛感", base: "温暖的午后斜光，光线穿透瓶身，呈现晶莹剔透的质感，背景自然虚化，色彩明亮清新。" },
    { id: "R3", title: "明亮生活化", base: "高调明亮的自然采光，强调玻璃的纯净度与液体的透明感，画面充满空气感与呼吸感。" },
    { id: "R4", title: "纯净光影", base: "极简自然光，侧逆光勾勒瓶身轮廓，光线在液体中产生细腻的折射，通透见底。" }
  ],
  [StyleCore.AMAZON_COMMERCIAL]: [
    { id: "A1", title: "纯净质感", base: "顶部柔光，背景干净，强调玻璃的通透与精油的色彩。" },
    { id: "A2", title: "影棚写实", base: "经典三点布光，细节锐利，无杂乱阴影。" },
    { id: "A3", title: "工业美学", base: "冷色调背景，硬朗的侧光，突显高端工业设计感。" }
  ]
};

// 场景逻辑配置映射
const SCENE_LOGIC_MAP: Record<SceneMode, { anchor: string; rule: string }> = {
  [SceneMode.HANGING]: {
    anchor: "车内后视镜高位挂载。物理：瓶盖紧贴后视镜下沿。",
    rule: "核心：挂绳和卡扣必须完全隐藏在后视镜背面。严禁在镜面反射或镜前看到任何塑料卡扣、易拉扣或挂绳。瓶中精油纯净，严禁出现吸管。"
  },
  [SceneMode.PLACEMENT]: {
    anchor: "汽车中控台或扶手箱皮革平面。物理：产品稳固直立。",
    rule: "核心：完整保留顶部易拉扣和挂绳环。强调皮革材质的纹理与接触投影。"
  },
  [SceneMode.HOME]: {
    anchor: "居家室内环境。物理：置于木质书桌、大理石窗台或极简咖啡桌上。",
    rule: "核心：背景应为室内绿植、暖色窗帘或书架，禁止出现任何车辆元素。完整保留零件。"
  },
  [SceneMode.OUTDOOR]: {
    anchor: "户外自然场景。物理：产品置于繁花丛中、翠绿草地或湿润的苔藓石块上。",
    rule: "核心：背景应为充满生命力的户外自然景观，如野花、嫩草、森林地表。光线应为斑驳的林间阳光（Dappled sunlight）。强调产品与自然元素的融合，如花瓣轻触瓶身。完整保留零件。"
  },
  [SceneMode.HUMAN]: {
    anchor: "人像互动。物理：由一位着装简约的模特手持或置于模特身边的台面上。",
    rule: "核心：画面包含细腻的手部质感或模糊的模特肩颈线。强调温暖的肤色光影。完整保留零件。"
  },
  [SceneMode.EXPERIENCE]: {
    anchor: "沉浸式车内闻香体验。产品挂于后视镜下方，从驾驶座或侧后方视角构图。",
    rule: "核心：背景中有一位优雅女性闭目享受清香，或者一群年轻人欢快出游。产品在前景，背景柔和虚化。强调情绪共鸣与香味的具象化。挂接点隐藏。"
  },
  [SceneMode.CINEMA]: {
    anchor: "电影调色场景。物理：极宽画幅构图，青橙（Teal and Orange）调色。",
    rule: "核心：强烈的明暗对比，可能有城市霓虹或雨夜窗外的模糊灯火，极具叙事感。完整保留零件。"
  },
  [SceneMode.CUSTOM]: {
    anchor: "自定义环境。",
    rule: "核心：根据用户意图构建环境，保持产品物理结构的完整呈现。"
  }
};

export const generateEnvPrompt = async (style: StyleCore, scene: SceneMode, isPro: boolean = false): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = isPro ? 'gemini-3-pro-preview' : 'gemini-3-flash-preview';
  
  const pool = SCENARIO_POOLS[style];
  const selectedScenario = pool[Math.floor(Math.random() * pool.length)];
  let logic = SCENE_LOGIC_MAP[scene] || SCENE_LOGIC_MAP[SceneMode.CUSTOM];

  // 特殊逻辑：亚马逊商用 + 自定义场景 = 强制纯白无缝背景特写
  const isAmazonCustom = style === StyleCore.AMAZON_COMMERCIAL && scene === SceneMode.CUSTOM;
  
  const amazonCustomLogic = {
    anchor: "纯白无缝背景（Seamless White Background）。物理：产品置于无限远背景墙前。",
    rule: "核心：强制生成纯白色背景，无任何杂物。使用不同光圈（如f/2.8, f/8）、焦距（如85mm, 100mm macro）等镜头语言。构图以特写（Close-up）为主，必须包含大量侧视角（Side view）或斜侧视角，展现产品厚度与材质。"
  };

  if (isAmazonCustom) {
    logic = amazonCustomLogic;
  }

  const systemPrompt = `你是一位【资深电商摄影师】。
任务：为一款车载香水润色一段摄影场景描述。

硬性要求：
1. **执行场景锚点**：当前拍摄环境为【${logic.anchor}】。
2. **遵守物理规则**：${logic.rule}
3. **风格内核**：基于【${selectedScenario.base}】进行扩充。
4. **通透感强调**：必须描述光线穿透玻璃瓶和香水的质感，强调“通透见底”、“能看到背景虚影”。
5. **氛围感**：追求自然光的“宁静”与“松弛”，严禁使用“做旧”、“低饱和”、“电影感”等沉重词汇。
6. **构图建议**：若是闻香体验，强调前景（产品）与背景（人物/空间）的虚实比例。
7. **字数约束**：50-80字，语言专业且实体化。

输出格式：
方案 ${selectedScenario.id} [${selectedScenario.title}] 场景：[润色后的描述]`;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: `生成环境描述，场景模式为：${scene}`,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.8,
      },
    });
    
    let text = response.text?.trim() || "";
    if (!text.includes(selectedScenario.id)) {
      return `方案 ${selectedScenario.id} [${selectedScenario.title}] 场景：${selectedScenario.base} ${logic.anchor}`;
    }
    
    return text;
  } catch (error: any) {
    if (error.message?.includes("429")) throw new Error("QUOTA_EXCEEDED");
    throw error;
  }
};

const buildReferenceRolePrompt = (referenceSet: ReferenceSet) => {
  let prompt = "REFERENCE IMAGE ROLES:\n";
  if (referenceSet.masterReference) {
    prompt += "- Master Reference: This is the exact product identity. Follow its geometry and details strictly.\n";
  }
  referenceSet.secondaryReferences.forEach((_, index) => {
    prompt += `- Secondary Angle Reference ${index + 1}: Use for geometry consistency from different perspectives.\n`;
  });
  if (referenceSet.detailReference) {
    prompt += `- Detail Reference: Focus on top assembly, rope, cap edges, and logo zone fidelity.\n`;
  }
  if (referenceSet.styleReference) {
    prompt += `- Style Reference: Use ONLY for environment, lighting, and mood. Do not copy product structure from this image.\n`;
  }
  return prompt;
};

const buildRefModePrompt = (refMode: ReferenceMode) => {
  if (refMode === ReferenceMode.LIGHTING) {
    return `REFERENCE MODE: LIGHTING. Use the reference image only for lighting mood, tonal balance, and atmosphere. Do not copy the subject identity or scene props. Preserve the uploaded product exactly.`;
  } else {
    return `REFERENCE MODE: COMPOSITION. Use the reference image only for composition, framing, camera angle, and spatial layout. Do not transfer object identity or material details. Preserve the uploaded product exactly.`;
  }
};

const buildTargetAnglePrompt = (angle: TargetAngle, customAngle?: string) => {
  if (angle === TargetAngle.CUSTOM) {
    return `CAMERA ANGLE: Follow the descriptive intent of the user prompt: "${customAngle || 'natural perspective'}". Allow for creative and dynamic framing.`;
  }

  const angleMap: Record<TargetAngle, string> = {
    [TargetAngle.FRONT]: "front view, eye-level, strictly symmetrical",
    [TargetAngle.LEFT_45]: "left-front three-quarter view, 45-degree angle from the left",
    [TargetAngle.RIGHT_45]: "right-front three-quarter view, 45-degree angle from the right",
    [TargetAngle.LEFT_SIDE]: "profile view from the left, 90-degree side view",
    [TargetAngle.RIGHT_SIDE]: "profile view from the right, 90-degree side view",
    [TargetAngle.TOP_VIEW]: "high-angle view, slight top-down perspective looking down at the product",
    [TargetAngle.BOTTOM_VIEW]: "low-angle view, slight bottom-up perspective looking up at the product",
    [TargetAngle.CUSTOM]: "" // Handled above
  };
  return `ABSOLUTE CAMERA ANGLE: ${angleMap[angle]}. This is a strict technical requirement. Do not deviate from this perspective.`;
};

const buildFullPrompt = (
  mode: GenerationMode,
  style: StyleCore,
  sku: ProductSKU,
  envPrompt: string,
  targetAngle: TargetAngle,
  customAngle: string | undefined,
  refMode: ReferenceMode,
  referenceSet: ReferenceSet,
  userNegativePrompt: string,
  scene: SceneMode,
  pass: 'STRUCTURE' | 'STYLE'
) => {
  let task = pass === 'STRUCTURE' 
    ? "TASK PHASE 1: STRUCTURE FIDELITY. Focus on maintaining exact product identity, silhouette, and target angle."
    : "TASK PHASE 2: STYLE ENHANCEMENT. Focus on lighting, material texture, and environmental integration.";

  const modeRules = mode === GenerationMode.WHITE_BG ? WHITE_BG_RULES : SCENE_RENDER_RULES;
  const effectiveEnvPrompt = mode === GenerationMode.WHITE_BG 
    ? "A professional, clean, high-end commercial packshot on a seamless pure white background. No environment, no distractions." 
    : envPrompt;

  return `
    ${task}
    ${buildReferenceRolePrompt(referenceSet)}
    ${PRODUCT_IDENTITY_RULES}
    ${modeRules}
    ${buildTargetAnglePrompt(targetAngle, customAngle)}
    ${buildRefModePrompt(refMode)}
    SCENE CONTEXT: ${effectiveEnvPrompt}
    VARIANT: ${SKU_PROMPTS[sku]}
    ${MATERIAL_CONSTRAINTS}
    NEGATIVE: ${userNegativePrompt}, ${pass === 'STRUCTURE' ? 'blur, glow, effects,' : ''} distortion, low quality.
  `;
};

export const generateProductImage = async (
  config: {
    mode: GenerationMode;
    style: StyleCore;
    sku: ProductSKU;
    envPrompt: string;
    ratio: string;
    referenceSet: ReferenceSet;
    negativePrompt: string;
    scene: SceneMode;
    refMode: ReferenceMode;
    targetAngle: TargetAngle;
    customAngle?: string;
    isPro?: boolean;
    imageSize?: string;
    twoStage?: boolean;
  }
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = config.isPro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image';

  if (config.twoStage) {
    // Stage 1: Structure Pass
    const structurePrompt = buildFullPrompt(
      GenerationMode.WHITE_BG, // Force white bg for structure pass
      config.style,
      config.sku,
      "Clean studio lighting, neutral background.",
      config.targetAngle,
      config.customAngle,
      config.refMode,
      config.referenceSet,
      config.negativePrompt,
      config.scene,
      'STRUCTURE'
    );

    const structureResult = await generateSinglePass(ai, model, structurePrompt, config.referenceSet, config.ratio, config.isPro, config.imageSize);

    // Stage 2: Style Pass (Refine the structure result)
    return await refineProductImage({
      currentImage: structureResult,
      refinementPrompt: config.envPrompt,
      refineType: RefineType.STYLE_REFINE,
      refineRegion: LocalEditRegion.NONE,
      style: config.style,
      sku: config.sku,
      ratio: config.ratio,
      negativePrompt: config.negativePrompt,
      isPro: config.isPro,
      imageSize: config.imageSize,
      referenceSet: config.referenceSet
    });
  }

  const fullPrompt = buildFullPrompt(
    config.mode,
    config.style,
    config.sku,
    config.envPrompt,
    config.targetAngle,
    config.customAngle,
    config.refMode,
    config.referenceSet,
    config.negativePrompt,
    config.scene,
    'STYLE'
  );

  return await generateSinglePass(ai, model, fullPrompt, config.referenceSet, config.ratio, config.isPro, config.imageSize);
};

const generateSinglePass = async (
  ai: any,
  model: string,
  prompt: string,
  referenceSet: ReferenceSet,
  ratio: string,
  isPro?: boolean,
  imageSize?: string
): Promise<string> => {
  const parts: any[] = [];
  if (referenceSet.masterReference) {
    parts.push({ inlineData: { mimeType: 'image/png', data: referenceSet.masterReference.split(',')[1] } });
  }
  referenceSet.secondaryReferences.forEach(img => {
    if (img) parts.push({ inlineData: { mimeType: 'image/png', data: img.split(',')[1] } });
  });
  if (referenceSet.detailReference) {
    parts.push({ inlineData: { mimeType: 'image/png', data: referenceSet.detailReference.split(',')[1] } });
  }
  if (referenceSet.styleReference) {
    parts.push({ inlineData: { mimeType: 'image/png', data: referenceSet.styleReference.split(',')[1] } });
  }
  parts.push({ text: prompt });

  const genConfig: any = {
    imageConfig: { aspectRatio: ratio as any }
  };
  if (isPro) genConfig.imageConfig.imageSize = imageSize;

  const response = await ai.models.generateContent({
    model: model,
    contents: { parts },
    config: genConfig
  });

  let imageUrl = '';
  const candidate = response.candidates?.[0];
  if (candidate?.content?.parts) {
    for (const part of candidate.content.parts) {
      if (part.inlineData) {
        imageUrl = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }
  }
  
  if (!imageUrl) throw new Error("IMAGE_GEN_FAILED");
  return imageUrl;
};

export const generateCandidateBatch = async (
  config: any,
  count: number = 4
): Promise<string[]> => {
  const promises = Array.from({ length: count }).map(() => generateProductImage(config));
  return Promise.all(promises);
};

export const refineProductImage = async (
  config: {
    currentImage: string;
    refinementPrompt: string;
    refineType: RefineType;
    refineRegion: LocalEditRegion;
    style: StyleCore;
    sku: ProductSKU;
    ratio: string;
    negativePrompt: string;
    isPro?: boolean;
    imageSize?: string;
    referenceSet?: ReferenceSet;
  }
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = config.isPro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image';

  const regionPrompt = config.refineRegion !== LocalEditRegion.NONE 
    ? `LOCAL EDIT REGION: ${config.refineRegion}. Focus changes ONLY on this area.` 
    : "";

  const typePrompt = config.refineType === RefineType.STRUCTURE_REFINE
    ? "REFINE TYPE: STRUCTURE. Fix geometry, angles, or component alignment. Keep style consistent."
    : "REFINE TYPE: STYLE. Enhance lighting, background, or atmosphere. Keep product structure strictly frozen.";

  const fullPrompt = `
    TASK: Refine and Edit the provided image.
    ${typePrompt}
    ${regionPrompt}
    USER FEEDBACK: ${config.refinementPrompt}
    ${PRODUCT_IDENTITY_RULES}
    ${MATERIAL_CONSTRAINTS}
    VARIANT: ${SKU_PROMPTS[config.sku]}
    NEGATIVE: ${config.negativePrompt}, distortion, low quality.
    INSTRUCTION: ${config.refineType === RefineType.STYLE_REFINE ? 'DO NOT change the product structure.' : 'Correct the product structure as requested.'}
  `;

  const parts: any[] = [
    { inlineData: { mimeType: 'image/png', data: config.currentImage.split(',')[1] } }
  ];
  
  if (config.referenceSet?.masterReference) {
    parts.push({ inlineData: { mimeType: 'image/png', data: config.referenceSet.masterReference.split(',')[1] } });
  }

  parts.push({ text: fullPrompt });

  const genConfig: any = {
    imageConfig: { aspectRatio: config.ratio as any }
  };
  if (config.isPro) genConfig.imageConfig.imageSize = config.imageSize;

  const response = await ai.models.generateContent({
    model: model,
    contents: { parts },
    config: genConfig
  });

  let imageUrl = '';
  const candidate = response.candidates?.[0];
  if (candidate?.content?.parts) {
    for (const part of candidate.content.parts) {
      if (part.inlineData) {
        imageUrl = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }
  }
  
  if (!imageUrl) throw new Error("IMAGE_REFINE_FAILED");
  return imageUrl;
};
