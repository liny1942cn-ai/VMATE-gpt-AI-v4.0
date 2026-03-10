
import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, 
  X, 
  Sparkles, 
  Download, 
  RefreshCw, 
  Layers, 
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Camera,
  Ban,
  Key,
  ShieldCheck,
  Zap,
  ArrowRightLeft,
  Save,
  FolderOpen,
  Edit3
} from 'lucide-react';
import { 
  StyleCore, 
  SceneMode, 
  ProductSKU, 
  AspectRatio,
  ReferenceMode,
  ReferenceRole,
  GenerationMode,
  TargetAngle,
  ReferenceSet,
  RefineType,
  LocalEditRegion
} from './types';
import { 
  SCENE_CONFIGS, 
  SKU_CONFIGS, 
  RATIO_OPTIONS,
  ANGLE_OPTIONS
} from './constants';
import { generateEnvPrompt, generateProductImage, refineProductImage, generateCandidateBatch } from './services/geminiService';

const DEFAULT_NEGATIVE_PROMPT = "胶片颗粒, 噪点, 灰尘, 杂质, 颗粒感, 魔法闪亮, 魔法光芒, 发光圆点, 非自然光斑, 特效粒子, 浮空粒子, 内部吸管, 导管, 内部塑料管, 包装盒, 纸盒, 变形的瓶子, 渲染图, 模糊, 低画质, film grain, noise, grit, dust, scratches, magic sparks, glowing light dots, unnatural glints, non-natural special effects, artificial starburst, floating magical particles, straw inside bottle, plastic tube inside glass, pump tube, packaging box, cardboard box, distorted bottle, low quality, 3d render, lowres";

const App: React.FC = () => {
  const [referenceSet, setReferenceSet] = useState<ReferenceSet>({
    masterReference: undefined,
    secondaryReferences: [],
    detailReference: undefined,
    styleReference: undefined
  });
  const [refMode, setRefMode] = useState<ReferenceMode>(ReferenceMode.LIGHTING);
  const [sku, setSku] = useState<ProductSKU>(ProductSKU.WHITE_TEA);
  const [style, setStyle] = useState<StyleCore>(StyleCore.REAL_PHOTOGRAPHY);
  const [scene, setScene] = useState<SceneMode>(SceneMode.HANGING);
  const [genMode, setGenMode] = useState<GenerationMode>(GenerationMode.SCENE_RENDER);
  const [targetAngle, setTargetAngle] = useState<TargetAngle>(TargetAngle.FRONT);
  const [customAngle, setCustomAngle] = useState('');
  const [candidateCount, setCandidateCount] = useState(1);
  
  const [envPrompt, setEnvPrompt] = useState<string>('');
  const [negativePrompt, setNegativePrompt] = useState<string>(DEFAULT_NEGATIVE_PROMPT);
  const [ratio, setRatio] = useState<AspectRatio>('1:1');
  
  const [hasUserKey, setHasUserKey] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [imageSize, setImageSize] = useState("1K");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isPromptGenerating, setIsPromptGenerating] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [selectedCandidateIndex, setSelectedCandidateIndex] = useState<number | null>(null);
  
  const [refineType, setRefineType] = useState<RefineType>(RefineType.STYLE_REFINE);
  const [refineRegion, setRefineRegion] = useState<LocalEditRegion>(LocalEditRegion.NONE);
  const [refinementPrompt, setRefinementPrompt] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio?.hasSelectedApiKey) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setHasUserKey(hasKey);
      }
    };
    checkKey();
  }, []);

  const ensureApiKey = async () => {
    if (isPro && window.aistudio) {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey && window.aistudio.openSelectKey) {
        await window.aistudio.openSelectKey();
        setHasUserKey(true);
      }
    }
  };

  const handleSwitchKey = async () => {
    if (window.aistudio?.openSelectKey) {
      try {
        await window.aistudio.openSelectKey();
        setHasUserKey(true);
        setError(null);
      } catch (e) {
        console.error("Key selection failed", e);
      }
    }
  };

  const [twoStage, setTwoStage] = useState(false);

  // Handle White Background mode logic
  useEffect(() => {
    if (genMode === GenerationMode.WHITE_BG) {
      setScene(SceneMode.CUSTOM);
    }
  }, [genMode]);

  const exportConfig = () => {
    const config = {
      sku,
      style,
      scene,
      envPrompt,
      negativePrompt,
      ratio,
      isPro,
      imageSize,
      genMode,
      targetAngle,
      twoStage,
      version: "4.0-controlled-workflow"
    };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vmate_config_v4_${new Date().getTime()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importConfig = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const config = JSON.parse(ev.target?.result as string);
        if (config.sku) setSku(config.sku);
        if (config.style) setStyle(config.style);
        if (config.scene) setScene(config.scene);
        if (config.envPrompt) setEnvPrompt(config.envPrompt);
        if (config.negativePrompt) setNegativePrompt(config.negativePrompt);
        if (config.ratio) setRatio(config.ratio);
        if (config.genMode) setGenMode(config.genMode);
        if (config.targetAngle) setTargetAngle(config.targetAngle);
        if (config.twoStage !== undefined) setTwoStage(config.twoStage);
        alert("配置已成功恢复！");
      } catch (err) {
        alert("无效的配置文件");
      }
    };
    reader.readAsText(file);
  };

  const generatePrompt = async () => {
    await ensureApiKey();
    setIsPromptGenerating(true);
    setError(null);
    try {
      const prompt = await generateEnvPrompt(style, scene, isPro);
      setEnvPrompt(prompt);
    } catch (err: any) {
      if (err.message?.includes("Requested entity was not found")) {
        setError("API Key 无效，请重新选择");
        setHasUserKey(false);
        handleSwitchKey();
      } else {
        setError(err.message === "QUOTA_EXCEEDED" ? "请求配额已满，请稍后再试。" : "环境描述生成失败");
      }
    } finally {
      setIsPromptGenerating(false);
    }
  };

  const handleRoleUpload = (role: ReferenceRole, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = ev.target?.result as string;
      setReferenceSet(prev => {
        const next = { ...prev };
        if (role === ReferenceRole.MASTER) next.masterReference = data;
        else if (role === ReferenceRole.DETAIL) next.detailReference = data;
        else if (role === ReferenceRole.STYLE) next.styleReference = data;
        else if (role === ReferenceRole.SECONDARY1) {
          const secondary = [...next.secondaryReferences];
          secondary[0] = data;
          next.secondaryReferences = secondary;
        } else if (role === ReferenceRole.SECONDARY2) {
          const secondary = [...next.secondaryReferences];
          secondary[1] = data;
          next.secondaryReferences = secondary;
        }
        return next;
      });
    };
    reader.readAsDataURL(file);
  };

  const startGeneration = async () => {
    if (!referenceSet.masterReference) {
      setError("请上传主参考图");
      return;
    }
    if (!envPrompt && genMode === GenerationMode.SCENE_RENDER) {
      setError("请生成环境描述");
      return;
    }
    await ensureApiKey();
    setIsGenerating(true);
    setError(null);
    setCandidates([]);
    setResultImage(null);
    setSelectedCandidateIndex(null);

    const config = {
      mode: genMode,
      style,
      sku,
      envPrompt,
      ratio,
      referenceSet,
      negativePrompt,
      scene,
      refMode,
      targetAngle,
      customAngle,
      isPro,
      imageSize,
      twoStage
    };

    try {
      if (candidateCount > 1) {
        const results = await generateCandidateBatch(config, candidateCount);
        setCandidates(results);
      } else {
        const result = await generateProductImage(config);
        setResultImage(result);
      }
      
      // Snapshot log
      console.log("Generation Snapshot:", {
        timestamp: new Date().toISOString(),
        config,
        candidateCount
      });

    } catch (err: any) {
      if (err.message?.includes("Requested entity was not found")) {
        setError("API Key 验证失败，请确认已开启计费并重新选择");
        setHasUserKey(false);
        handleSwitchKey();
      } else if (err.message === "QUOTA_EXCEEDED") {
        setError("配额已耗尽，请更换密钥或稍后重试");
      } else {
        setError("生成失败，请检查网络或授权状态");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const startRefinement = async () => {
    const source = resultImage || (selectedCandidateIndex !== null ? candidates[selectedCandidateIndex] : null);
    if (!source) return;
    if (!refinementPrompt.trim()) {
      setError("请输入修改描述");
      return;
    }
    await ensureApiKey();
    setIsRefining(true);
    setError(null);
    try {
      const result = await refineProductImage({
        currentImage: source,
        refinementPrompt,
        refineType,
        refineRegion,
        style,
        sku,
        ratio,
        negativePrompt,
        isPro,
        imageSize,
        referenceSet
      });
      setResultImage(result);
      setCandidates([]);
      setSelectedCandidateIndex(null);
      setRefinementPrompt('');
    } catch (err: any) {
      if (err.message?.includes("Requested entity was not found")) {
        setError("API Key 验证失败");
        setHasUserKey(false);
        handleSwitchKey();
      } else {
        setError("修改失败，请重试");
      }
    } finally {
      setIsRefining(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F4F5]">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-black p-2 rounded flex items-center justify-center shadow-lg">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-black text-zinc-950 tracking-tight uppercase leading-none">VMATE 星芒系列</h1>
              <p className="text-[10px] text-emerald-600 font-bold tracking-[0.2em] uppercase mt-1 flex items-center gap-1.5">
                <ShieldCheck className="w-3 h-3" /> V3.10 闻香场景专项版
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 border-r border-zinc-200 pr-3 mr-1">
              <button 
                onClick={exportConfig}
                className="p-2 hover:bg-zinc-100 rounded-lg text-zinc-500 hover:text-zinc-900 transition-all flex items-center gap-1.5"
                title="导出备份当前配置"
              >
                <Save className="w-4 h-4" />
                <span className="text-[11px] font-bold uppercase">备份</span>
              </button>
              <label 
                className="p-2 hover:bg-zinc-100 rounded-lg text-zinc-500 hover:text-zinc-900 transition-all flex items-center gap-1.5 cursor-pointer"
                title="从备份恢复配置"
              >
                <FolderOpen className="w-4 h-4" />
                <span className="text-[11px] font-bold uppercase">恢复</span>
                <input type="file" accept=".json" onChange={importConfig} className="hidden" />
              </label>
            </div>
            <button 
              onClick={handleSwitchKey}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-950 text-white rounded-lg text-[11px] font-black uppercase transition-all hover:bg-zinc-800 shadow-sm"
            >
              <Key className="w-4 h-4" /> 切换密钥
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1600px] mx-auto w-full px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column */}
        <div className="lg:col-span-3 space-y-6 overflow-y-auto pr-2">
          <section className="bg-white rounded-xl p-5 shadow-sm border border-zinc-200">
            <h2 className="text-xs font-black text-zinc-900 flex items-center gap-2 mb-5 uppercase tracking-widest">
              <span className="w-5 h-5 bg-zinc-950 text-white rounded flex items-center justify-center text-[10px]">01</span>
              角色化参考图
            </h2>
            <div className="space-y-5">
              {/* Master Reference */}
              <div>
                <label className="text-[11px] font-black text-zinc-400 uppercase tracking-wider block mb-2">主参考图 (Master Identity)</label>
                <div className="relative aspect-square rounded-lg border-2 border-dashed border-zinc-200 overflow-hidden bg-zinc-50 group">
                  {referenceSet.masterReference ? (
                    <>
                      <img src={referenceSet.masterReference} className="w-full h-full object-cover" alt="Master" />
                      <button onClick={() => setReferenceSet(prev => ({ ...prev, masterReference: undefined }))} className="absolute top-2 right-2 bg-black/80 text-white p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-4 h-4" /></button>
                    </>
                  ) : (
                    <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-100 transition-all">
                      <Upload className="w-6 h-6 text-zinc-300 mb-2" />
                      <span className="text-[10px] text-zinc-400 font-bold uppercase">上传主图</span>
                      <input type="file" accept="image/*" onChange={(e) => handleRoleUpload(ReferenceRole.MASTER, e)} className="hidden" />
                    </label>
                  )}
                </div>
              </div>

              {/* Secondary References */}
              <div className="grid grid-cols-2 gap-3">
                {[ReferenceRole.SECONDARY1, ReferenceRole.SECONDARY2].map((role, idx) => (
                  <div key={role}>
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block mb-2">辅助角度 {idx + 1}</label>
                    <div className="relative aspect-square rounded-lg border border-dashed border-zinc-200 overflow-hidden bg-zinc-50 group">
                      {referenceSet.secondaryReferences[idx] ? (
                        <>
                          <img src={referenceSet.secondaryReferences[idx]} className="w-full h-full object-cover" alt={`Secondary ${idx + 1}`} />
                          <button onClick={() => setReferenceSet(prev => {
                            const next = { ...prev };
                            const secondary = [...next.secondaryReferences];
                            secondary[idx] = '';
                            next.secondaryReferences = secondary;
                            return next;
                          })} className="absolute top-1 right-1 bg-black/80 text-white p-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-3 h-3" /></button>
                        </>
                      ) : (
                        <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-100 transition-all">
                          <Upload className="w-4 h-4 text-zinc-300 mb-1" />
                          <input type="file" accept="image/*" onChange={(e) => handleRoleUpload(role, e)} className="hidden" />
                        </label>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Detail & Style */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { role: ReferenceRole.DETAIL, label: '细节参考', value: referenceSet.detailReference },
                  { role: ReferenceRole.STYLE, label: '风格参考', value: referenceSet.styleReference }
                ].map(({ role, label, value }) => (
                  <div key={role}>
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block mb-2">{label}</label>
                    <div className="relative aspect-square rounded-lg border border-dashed border-zinc-200 overflow-hidden bg-zinc-50 group">
                      {value ? (
                        <>
                          <img src={value} className="w-full h-full object-cover" alt={label} />
                          <button onClick={() => setReferenceSet(prev => ({ ...prev, [role === ReferenceRole.DETAIL ? 'detailReference' : 'styleReference']: undefined }))} className="absolute top-1 right-1 bg-black/80 text-white p-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-3 h-3" /></button>
                        </>
                      ) : (
                        <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-100 transition-all">
                          <Upload className="w-4 h-4 text-zinc-300 mb-1" />
                          <input type="file" accept="image/*" onChange={(e) => handleRoleUpload(role, e)} className="hidden" />
                        </label>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-black text-zinc-400 mb-3 uppercase tracking-wider">配色方案 (SKU)</label>
                <div className="grid grid-cols-1 gap-2">
                  {SKU_CONFIGS.map(s => (
                    <button
                      key={s.id}
                      onClick={() => setSku(s.id)}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg border transition-all ${sku === s.id ? 'border-zinc-950 bg-zinc-50 shadow-sm' : 'border-zinc-100 hover:bg-zinc-50 text-zinc-500'}`}
                    >
                      <div className={`w-3 h-3 rounded-full ${s.color}`} />
                      <span className={`text-[12px] font-bold ${sku === s.id ? 'text-zinc-900' : ''}`}>{s.label}</span>
                      {sku === s.id && <CheckCircle2 className="w-4 h-4 text-zinc-950 ml-auto" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-xl p-5 shadow-sm border border-zinc-200">
            <h2 className="text-xs font-black text-zinc-900 flex items-center gap-2 mb-5 uppercase tracking-widest">
              <span className="w-5 h-5 bg-zinc-950 text-white rounded flex items-center justify-center text-[10px]">02</span>
              风格内核
            </h2>
            <div className="space-y-3">
              {[
                { id: StyleCore.REAL_PHOTOGRAPHY, label: '真实摄影', desc: '艺术虚化、氛围灯效、高透镜面', icon: <Camera className="w-4 h-4" /> },
                { id: StyleCore.AMAZON_COMMERCIAL, label: '亚马逊商用', desc: '全焦锐利、工业白底/场景、高还原', icon: <Layers className="w-4 h-4" /> }
              ].map(opt => (
                <button
                  key={opt.id}
                  onClick={() => setStyle(opt.id)}
                  className={`w-full p-4 rounded-xl border-2 text-left transition-all ${style === opt.id ? 'border-zinc-950 bg-zinc-50 shadow-md' : 'border-zinc-100 hover:border-zinc-200'}`}
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <div className={`p-1.5 rounded-lg ${style === opt.id ? 'bg-zinc-950 text-white' : 'bg-zinc-100 text-zinc-400'}`}>{opt.icon}</div>
                    <span className="text-[13px] font-black text-zinc-900">{opt.label}</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 font-medium leading-relaxed">{opt.desc}</p>
                </button>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-xl p-5 shadow-sm border border-zinc-200">
            <h2 className="text-xs font-black text-zinc-900 flex items-center gap-2 mb-3 uppercase tracking-widest">
              <Ban className="w-4 h-4" /> 排除规则
            </h2>
            <textarea
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              className="w-full h-24 p-3 rounded-lg border border-zinc-100 bg-zinc-50 text-[11px] font-medium leading-relaxed resize-none focus:ring-1 focus:ring-zinc-950 outline-none"
              placeholder="输入不希望出现的元素..."
            />
          </section>
        </div>

        {/* Center - Workspace */}
        <div className="lg:col-span-6 flex flex-col items-stretch h-full">
          <div className="bg-white rounded-2xl p-6 shadow-xl border border-zinc-200 flex flex-col h-full overflow-hidden">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <span className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest ${isPro ? 'bg-zinc-950 text-white' : 'bg-zinc-100 text-zinc-500'}`}>
                  {isPro ? 'Gemini 3 Pro Rendering' : 'Gemini 2.5 Flash Rendering'}
                </span>
                {isGenerating && (
                  <span className="flex items-center gap-2 text-[11px] font-black text-emerald-600 animate-pulse">
                    <ArrowRightLeft className="w-3.5 h-3.5 animate-spin" /> 执行逻辑中...
                  </span>
                )}
              </div>
              {resultImage && (
                <button 
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = resultImage;
                    link.download = `VMATE_${Date.now()}.png`;
                    link.click();
                  }}
                  className="bg-zinc-950 hover:bg-zinc-800 text-white px-5 py-2 rounded-full text-[11px] font-black flex items-center gap-2 shadow-lg transition-all active:scale-95 uppercase tracking-wider"
                >
                  <Download className="w-4 h-4" /> 导出原图
                </button>
              )}
            </div>

            <div className="flex-1 rounded-2xl overflow-hidden bg-zinc-50 border border-zinc-100 flex items-center justify-center relative shadow-inner">
              {candidates.length > 0 ? (
                <div className="grid grid-cols-2 gap-4 p-4 w-full h-full overflow-y-auto">
                  {candidates.map((img, idx) => (
                    <div 
                      key={idx} 
                      onClick={() => setSelectedCandidateIndex(idx)}
                      className={`relative rounded-xl overflow-hidden cursor-pointer border-4 transition-all ${selectedCandidateIndex === idx ? 'border-zinc-950 shadow-xl scale-[1.02]' : 'border-transparent hover:border-zinc-200'}`}
                    >
                      <img src={img} className="w-full h-full object-cover" alt={`Candidate ${idx + 1}`} />
                      <div className="absolute bottom-2 left-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">候选 {idx + 1}</div>
                      {selectedCandidateIndex === idx && (
                        <div className="absolute top-2 right-2 bg-zinc-950 text-white p-1 rounded-full shadow-lg">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : resultImage ? (
                <img src={resultImage} className="max-w-full max-h-full object-contain" alt="Output" />
              ) : (
                <div className="text-center space-y-4 px-12">
                  {isGenerating ? (
                    <div className="space-y-5 flex flex-col items-center">
                      <div className="w-12 h-12 border-2 border-zinc-200 border-t-zinc-950 rounded-full animate-spin"></div>
                      <div className="flex flex-col items-center gap-2">
                        <p className="text-xs font-black text-zinc-900 uppercase tracking-widest">高精度物理渲染中...</p>
                        <p className="text-[10px] text-zinc-400 font-bold uppercase">正在调优光影与场景耦合</p>
                      </div>
                    </div>
                  ) : (
                    <div className="opacity-10 flex flex-col items-center gap-4">
                      <ImageIcon className="w-16 h-16" />
                      <p className="text-xs font-black uppercase tracking-[0.4em]">等待渲染任务</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {(resultImage || selectedCandidateIndex !== null) && !isGenerating && (
              <div className="mt-4 p-4 bg-zinc-50 rounded-xl border border-zinc-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Edit3 className="w-4 h-4 text-zinc-900" />
                    <span className="text-[11px] font-black text-zinc-900 uppercase tracking-widest">受控微调 (Controlled Refine)</span>
                  </div>
                  <div className="flex gap-2">
                    <select 
                      value={refineType} 
                      onChange={(e) => setRefineType(e.target.value as RefineType)}
                      className="bg-white border border-zinc-200 rounded px-2 py-1 text-[10px] font-bold uppercase outline-none"
                    >
                      <option value={RefineType.STYLE_REFINE}>风格微调</option>
                      <option value={RefineType.STRUCTURE_REFINE}>结构微调</option>
                    </select>
                    <select 
                      value={refineRegion} 
                      onChange={(e) => setRefineRegion(e.target.value as LocalEditRegion)}
                      className="bg-white border border-zinc-200 rounded px-2 py-1 text-[10px] font-bold uppercase outline-none"
                    >
                      <option value={LocalEditRegion.NONE}>全图范围</option>
                      <option value={LocalEditRegion.BACKGROUND}>只改背景</option>
                      <option value={LocalEditRegion.TOP_ASSEMBLY}>只改顶部挂件</option>
                      <option value={LocalEditRegion.CAP_LOGO}>只改木盖与 Logo</option>
                      <option value={LocalEditRegion.GLASS_LIQUID}>只改玻璃与液体</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-2">
                  <textarea
                    value={refinementPrompt}
                    onChange={(e) => setRefinementPrompt(e.target.value)}
                    placeholder="描述你不满意的地方，例如：'背景再亮一点'、'修复顶部挂绳结构'..."
                    className="flex-1 h-16 p-3 rounded-lg border border-zinc-200 bg-white text-[11px] font-medium leading-relaxed resize-none focus:ring-1 focus:ring-zinc-950 outline-none"
                  />
                  <button
                    onClick={startRefinement}
                    disabled={isRefining || !refinementPrompt.trim()}
                    className={`px-4 rounded-lg font-black text-[11px] uppercase tracking-wider flex flex-col items-center justify-center gap-1.5 transition-all ${isRefining || !refinementPrompt.trim() ? 'bg-zinc-100 text-zinc-300 cursor-not-allowed' : 'bg-zinc-950 text-white hover:bg-zinc-800 active:scale-95'}`}
                  >
                    {isRefining ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{isRefining ? '修复中' : '立即改进'}</span>
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="mt-5 bg-red-50 border border-red-100 p-5 rounded-xl flex flex-col gap-4 text-red-600 text-[11px] font-black uppercase">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-1.5">
                    <p>{error}</p>
                    <p className="text-[10px] opacity-75 normal-case italic font-medium">提示: 接口异常，建议备份当前配置后刷新页面重试。</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <button onClick={handleSwitchKey} className="flex-1 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center justify-center gap-2"><Key className="w-4 h-4" /> 刷新授权</button>
                  <button onClick={() => setIsPro(false)} className="flex-1 py-2 bg-white border border-red-200 text-red-600 rounded-lg hover:bg-red-50 flex items-center justify-center gap-2"><Zap className="w-4 h-4" /> 切换引擎</button>
                </div>
              </div>
            )}

            <div className="mt-8">
              <button
                onClick={startGeneration}
                disabled={isGenerating}
                className={`w-full py-5 rounded-2xl font-black text-sm uppercase tracking-[0.3em] flex items-center justify-center gap-3 shadow-2xl transition-all ${isGenerating ? 'bg-zinc-200 text-zinc-400 cursor-not-allowed' : 'bg-zinc-950 text-white hover:bg-zinc-900 active:translate-y-1 active:shadow-none'}`}
              >
                {isGenerating ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                {isGenerating ? '正在执行摄影物理渲染...' : '开始渲染星芒视觉'}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-3 space-y-4 flex flex-col overflow-y-auto pl-2">
          <section className="bg-white rounded-xl p-4 shadow-sm border border-zinc-200">
            <h2 className="text-xs font-black text-zinc-900 flex items-center gap-2 mb-4 uppercase tracking-widest">
              <span className="w-5 h-5 bg-zinc-950 text-white rounded flex items-center justify-center text-[10px]">03</span>
              生成模式与视角
            </h2>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block mb-2">生成模式</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: GenerationMode.WHITE_BG, label: '白底图' },
                    { id: GenerationMode.SCENE_RENDER, label: '场景图' }
                  ].map(m => (
                    <button
                      key={m.id}
                      onClick={() => setGenMode(m.id)}
                      className={`py-2 px-3 rounded-lg border text-[11px] font-black transition-all ${genMode === m.id ? 'bg-zinc-950 text-white border-zinc-950' : 'bg-white text-zinc-500 border-zinc-100 hover:border-zinc-200'}`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block mb-2">目标视角</label>
                <select 
                  value={targetAngle} 
                  onChange={(e) => setTargetAngle(e.target.value as TargetAngle)}
                  className="w-full bg-zinc-50 border border-zinc-100 rounded-lg px-3 py-2 text-[11px] font-bold outline-none focus:ring-1 focus:ring-zinc-950"
                >
                  {ANGLE_OPTIONS.map(a => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
                {targetAngle === TargetAngle.CUSTOM && (
                  <input 
                    type="text" 
                    value={customAngle} 
                    onChange={(e) => setCustomAngle(e.target.value)}
                    placeholder="例如：左侧 30° 俯视"
                    className="w-full mt-2 bg-zinc-50 border border-zinc-100 rounded-lg px-3 py-2 text-[11px] font-bold outline-none focus:ring-1 focus:ring-zinc-950"
                  />
                )}
              </div>

              <div>
                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block mb-2">参考模式 (Reference Mode)</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: ReferenceMode.LIGHTING, label: '光影参考' },
                    { id: ReferenceMode.COMPOSITION, label: '构图参考' }
                  ].map(m => (
                    <button
                      key={m.id}
                      onClick={() => setRefMode(m.id)}
                      className={`py-2 px-3 rounded-lg border text-[11px] font-black transition-all ${refMode === m.id ? 'bg-zinc-950 text-white border-zinc-950' : 'bg-white text-zinc-500 border-zinc-100 hover:border-zinc-200'}`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-zinc-50 rounded-lg border border-zinc-100">
                <div className="flex flex-col">
                  <span className="text-[11px] font-black text-zinc-900 uppercase">双阶段生成 (Two-Stage)</span>
                  <span className="text-[9px] text-zinc-400 font-bold uppercase">结构 Pass + 风格 Pass</span>
                </div>
                <button 
                  onClick={() => setTwoStage(!twoStage)}
                  className={`w-10 h-5 rounded-full relative transition-all ${twoStage ? 'bg-zinc-950' : 'bg-zinc-200'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${twoStage ? 'left-6' : 'left-1'}`} />
                </button>
              </div>

              <div>
                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block mb-2">候选数量</label>
                <div className="grid grid-cols-2 gap-2">
                  {[1, 4].map(c => (
                    <button
                      key={c}
                      onClick={() => setCandidateCount(c)}
                      className={`py-2 px-3 rounded-lg border text-[11px] font-black transition-all ${candidateCount === c ? 'bg-zinc-950 text-white border-zinc-950' : 'bg-white text-zinc-500 border-zinc-100 hover:border-zinc-200'}`}
                    >
                      {c} 张候选
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-xl p-4 shadow-sm border border-zinc-200">
            <h2 className="text-xs font-black text-zinc-900 flex items-center gap-2 mb-4 uppercase tracking-widest">
              <span className="w-5 h-5 bg-zinc-950 text-white rounded flex items-center justify-center text-[10px]">04</span>
              场景与描述
            </h2>
            <div className="grid grid-cols-2 gap-2 mb-4">
              {SCENE_CONFIGS.map(sc => {
                const isDisabled = genMode === GenerationMode.WHITE_BG && sc.id !== SceneMode.CUSTOM;
                return (
                  <button
                    key={sc.id}
                    onClick={() => !isDisabled && setScene(sc.id)}
                    disabled={isDisabled}
                    className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all ${isDisabled ? 'opacity-30 cursor-not-allowed grayscale' : ''} ${scene === sc.id ? 'border-zinc-950 bg-zinc-50 shadow-sm' : 'border-zinc-100 hover:border-zinc-200'}`}
                  >
                    <div className={`p-2 rounded-lg shrink-0 ${scene === sc.id ? 'bg-zinc-950 text-white' : 'bg-zinc-100 text-zinc-400'}`}>
                      {React.cloneElement(sc.icon as React.ReactElement<any>, { className: 'w-3.5 h-3.5' })}
                    </div>
                    <div className="text-left min-w-0">
                      <span className="block text-[12px] font-black text-zinc-900 leading-tight truncate">{sc.label}</span>
                      <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-tighter truncate block">{sc.subLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bg-white rounded-xl p-4 shadow-sm border border-zinc-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-black text-zinc-900 uppercase tracking-widest">云端摄影指令</h2>
              <button 
                onClick={generatePrompt}
                disabled={isPromptGenerating}
                className="text-[11px] font-black text-zinc-950 underline flex items-center gap-1.5 uppercase disabled:opacity-30 hover:opacity-80 transition-opacity"
              >
                {isPromptGenerating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                重选方案
              </button>
            </div>
            <textarea
              value={envPrompt}
              onChange={(e) => setEnvPrompt(e.target.value)}
              placeholder="点击生成按钮，匹配摄影描述方案..."
              className="w-full h-40 p-3 rounded-lg border border-zinc-100 bg-zinc-50 text-[11px] font-medium leading-relaxed resize-none focus:ring-1 focus:ring-zinc-950 outline-none"
            />
            {!envPrompt && (
              <button 
                onClick={generatePrompt}
                disabled={isPromptGenerating}
                className="w-full mt-3 py-3 rounded-lg border-2 border-dashed border-zinc-200 text-zinc-400 text-[11px] font-black uppercase hover:border-zinc-950 hover:text-zinc-950 transition-all"
              >
                匹配随机摄影方案
              </button>
            )}
          </section>

          <section className="bg-white rounded-xl p-4 shadow-sm border border-zinc-200">
            <h2 className="text-xs font-black text-zinc-900 mb-4 uppercase tracking-widest">画幅比例</h2>
            <div className="grid grid-cols-2 gap-2">
              {RATIO_OPTIONS.map(r => (
                <button
                  key={r.value}
                  onClick={() => setRatio(r.value)}
                  className={`py-2 px-3 rounded-lg border text-[11px] font-black transition-all ${ratio === r.value ? 'bg-zinc-950 text-white border-zinc-950' : 'bg-white text-zinc-500 border-zinc-100 hover:border-zinc-200'}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default App;
