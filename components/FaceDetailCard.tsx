
import React, { useState, useEffect } from 'react';
import { FaceDetection } from '../types';

interface FaceDetailCardProps {
  face: FaceDetection;
  index: number;
}

const FEATURE_DESCRIPTIONS: Record<string, string> = {
  'glasses': 'Optical occlusion of the ocular region. May affect iris scanning accuracy.',
  'sunglasses': 'Total ocular masking. Critical biometric data loss in the upper facial quadrant.',
  'beard': 'Lower facial structure occlusion. Masks jawline and perioral landmarks.',
  'mustache': 'Philtrum landmark modification. Affects upper lip micro-expression detection.',
  'stubble': 'Skin texture variance. High-frequency detail used in forensic skin analysis.',
  'scar': 'Unique permanent biometric marker. High-value individual identification point.',
  'tattoo': 'Dermal pigment modification. Significant for persistent identity tracking.',
  'earrings': 'Accessory marker. Potential identifier for cultural or personal profile matching.',
  'hat': 'Upper cranium occlusion. Obscures hairline and forehead landmarks.',
  'makeup': 'Surface pigmentation. Can dampen micro-expression intensity or hide skin texture.',
  'piercing': 'Localized metal signature. Specific biometric landmark modifier.',
  'freckles': 'Natural skin texture pattern. Unique distribution useful for identity verification.',
  'mole': 'Persistent localized pigmentation. High-reliability biometric anchor point.'
};

const getFeatureDescription = (feature: string) => {
  const f = feature.toLowerCase();
  for (const key in FEATURE_DESCRIPTIONS) {
    if (f.includes(key)) return FEATURE_DESCRIPTIONS[key];
  }
  return "Detected biometric unique feature or accessory requiring specific analysis.";
};

const FaceDetailCard: React.FC<FaceDetailCardProps> = ({ face, index }) => {
  const [showBehaviorTooltip, setShowBehaviorTooltip] = useState(false);
  const [hoveredFeature, setHoveredFeature] = useState<string | null>(null);
  const intensity = face.attributes.emotionIntensity;
  
  // Audio alert for high intensity detections
  useEffect(() => {
    if (intensity > 0.8) {
      const playHighIntensityAlert = () => {
        try {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          if (!AudioContextClass) return;
          
          const audioCtx = new AudioContextClass();
          const oscillator = audioCtx.createOscillator();
          const gainNode = audioCtx.createGain();

          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(1200, audioCtx.currentTime);
          oscillator.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.1);

          gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);

          oscillator.connect(gainNode);
          gainNode.connect(audioCtx.destination);

          oscillator.start();
          oscillator.stop(audioCtx.currentTime + 0.1);
          
          setTimeout(() => audioCtx.close(), 200);
        } catch (e) {
          console.debug("Audio alert deferred: waiting for user interaction.");
        }
      };

      playHighIntensityAlert();
    }
  }, [intensity]);

  const getIntensityColor = (val: number) => {
    if (val < 0.3) return 'text-slate-400';
    if (val < 0.6) return 'text-blue-400';
    if (val < 0.8) return 'text-amber-400';
    return 'text-red-500';
  };

  const getIntensityBg = (val: number) => {
    if (val < 0.3) return 'bg-slate-500';
    if (val < 0.6) return 'bg-blue-500';
    if (val < 0.8) return 'bg-amber-500';
    return 'bg-red-600';
  };

  const getIntensityShadow = (val: number) => {
    if (val < 0.3) return 'shadow-[0_0_8px_rgba(148,163,184,0.4)]';
    if (val < 0.6) return 'shadow-[0_0_10px_rgba(59,130,246,0.6)]';
    if (val < 0.8) return 'shadow-[0_0_12px_rgba(245,158,11,0.6)]';
    return 'shadow-[0_0_15px_rgba(239,68,68,0.8)]';
  };

  const getEmotionDotColor = (label: string) => {
    const l = label.toLowerCase();
    if (l.includes('joy') || l.includes('happy')) return 'bg-green-500';
    if (l.includes('sad')) return 'bg-blue-500';
    if (l.includes('anger') || l.includes('angry')) return 'bg-red-500';
    if (l.includes('fear') || l.includes('anxious')) return 'bg-purple-500';
    if (l.includes('disgust')) return 'bg-emerald-800';
    if (l.includes('surprise')) return 'bg-yellow-400';
    return 'bg-slate-400';
  };

  const topEmotions = [...(face.attributes.emotion_breakdown || [])]
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return (
    <div className="glass-morphism rounded-xl p-4 flex flex-col space-y-3 border-l-4 border-l-blue-500 animate-in fade-in slide-in-from-right duration-500 relative overflow-visible">
      {intensity > 0.8 && (
        <div className="absolute inset-0 bg-red-500/5 pointer-events-none animate-pulse"></div>
      )}

      <div className="flex justify-between items-center relative z-10">
        <div className="flex items-center">
          <h3 className="text-sm font-bold text-blue-400 tracking-widest uppercase flex items-center">
            <span className="mr-2">Target #{index + 1}</span>
            {intensity > 0.8 && (
              <span className="flex h-2 w-2 rounded-full bg-red-500 animate-ping"></span>
            )}
          </h3>
          {intensity > 0.8 && (
             <span className="ml-2 px-1.5 py-0.5 bg-red-500/10 border border-red-500/30 text-[8px] text-red-400 font-bold rounded uppercase animate-pulse">
               High Variance
             </span>
          )}
        </div>
        <span className="text-[10px] bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full border border-blue-500/30">
          CONF: {(face.attributes.confidence * 100).toFixed(1)}%
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 relative z-10">
        <div className="col-span-2">
          <p className="text-[10px] text-slate-400 uppercase tracking-tight">Primary & Nuanced States</p>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <div className="flex items-center space-x-2">
              <p className="text-sm font-bold capitalize text-white">{face.attributes.emotion}</p>
              <div className="flex space-x-1 items-center px-2 py-0.5 bg-slate-900/50 rounded-full border border-slate-800/50">
                {topEmotions.map((e, i) => (
                  <div 
                    key={i}
                    className={`w-1.5 h-1.5 rounded-full ${getEmotionDotColor(e.label)}`}
                    style={{ 
                      opacity: Math.max(0.3, e.score),
                      transform: `scale(${0.8 + e.score * 0.4})`
                    }}
                    title={`${e.label}: ${(e.score * 100).toFixed(0)}%`}
                  />
                ))}
              </div>
            </div>
            {face.attributes.emotion_nuances?.map((nuance, i) => (
              <span key={i} className="text-[9px] text-blue-300/80 bg-blue-500/5 border border-blue-500/20 px-1.5 py-0.5 rounded italic">
                {nuance}
              </span>
            ))}
          </div>
        </div>
        
        <div className="flex flex-col col-span-2 sm:col-span-1">
          <p className="text-[10px] text-slate-400 uppercase tracking-tight flex items-center">
            Intensity
            <svg 
              xmlns="http://www.w3.org/2000/svg" 
              viewBox="0 0 24 24" 
              fill="currentColor" 
              className={`ml-1 h-3 w-3 transition-all duration-500 ${getIntensityColor(intensity)}`}
              style={{ transform: `scale(${0.8 + intensity * 0.4})` }}
            >
              <path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752.752 0 01-.704 0l-.003-.001z" />
            </svg>
          </p>
          <p className={`text-sm font-mono ${getIntensityColor(intensity)} font-bold`}>
            {(intensity * 100).toFixed(0)}%
          </p>
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800 mt-1 shadow-inner">
            <div 
              className={`h-full transition-all duration-700 ease-out ${getIntensityBg(intensity)} ${getIntensityShadow(intensity)}`} 
              style={{ width: `${Math.min(100, Math.max(0, intensity * 100))}%` }}
            ></div>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 space-y-1">
          <p className="text-[10px] text-slate-400 uppercase tracking-tight">Biometric Profile</p>
          <div className="flex justify-between text-[11px] text-slate-300">
            <span>Age: {face.attributes.estimated_age}</span>
            <span>Sex: {face.attributes.gender}</span>
          </div>
        </div>

        <div className="col-span-2 pt-1 border-t border-slate-800/50">
          <p className="text-[10px] text-slate-400 uppercase tracking-tight mb-2">Emotion Breakdown</p>
          <div className="grid grid-cols-1 gap-1.5">
            {face.attributes.emotion_breakdown?.filter(e => e.score > 0.1).map((e, i) => (
              <div key={i} className="flex items-center space-x-2">
                <span className="text-[9px] w-12 text-slate-400 uppercase font-mono">{e.label}</span>
                <div className="flex-1 h-1 bg-slate-900 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500/40" style={{ width: `${e.score * 100}%` }}></div>
                </div>
                <span className="text-[8px] text-slate-500">{(e.score * 100).toFixed(0)}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-2 pt-1 relative">
          <div className="flex justify-between items-center mb-1">
            <p className="text-[10px] text-slate-400 uppercase tracking-tight">Behavioral Analysis</p>
            <div 
              onMouseEnter={() => setShowBehaviorTooltip(true)}
              onMouseLeave={() => setShowBehaviorTooltip(false)}
              className="cursor-help"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-blue-400 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          
          <div 
            className="bg-slate-900/40 border border-slate-800 rounded p-2 transition-colors hover:border-blue-500/30 group cursor-default"
            onMouseEnter={() => setShowBehaviorTooltip(true)}
            onMouseLeave={() => setShowBehaviorTooltip(false)}
          >
            <p className="text-[11px] leading-relaxed text-slate-300 italic line-clamp-2">
              {face.attributes.emotion_context || "No behavioral markers detected."}
            </p>
          </div>

          {showBehaviorTooltip && (
            <div className="absolute bottom-full left-0 mb-2 w-full z-50 animate-in fade-in zoom-in duration-200">
              <div className="bg-slate-900 border border-blue-500/50 rounded-lg p-3 shadow-[0_10px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl">
                <div className="flex items-center space-x-2 mb-2 border-b border-slate-800 pb-1.5">
                  <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                  <h4 className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Extended Context</h4>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-200">
                  {face.attributes.emotion_context || "Awaiting further physiological data points for deeper analysis."}
                </p>
                <div className="mt-2 flex justify-end">
                   <span className="text-[8px] text-slate-500 uppercase font-mono">Micro-expression scan: ACTIVE</span>
                </div>
              </div>
              <div className="w-3 h-3 bg-slate-900 border-r border-b border-blue-500/50 rotate-45 mx-auto -mt-1.5"></div>
            </div>
          )}
        </div>

        <div className="col-span-2 pt-1 relative">
          <p className="text-[10px] text-slate-400 uppercase tracking-tight">Notable Features</p>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {face.attributes.notable_features.length > 0 ? (
              face.attributes.notable_features.map((feature, i) => (
                <div key={i} className="relative group/tag">
                  <span 
                    onMouseEnter={() => setHoveredFeature(feature)}
                    onMouseLeave={() => setHoveredFeature(null)}
                    className="text-[9px] cursor-help bg-slate-800/80 text-slate-300 px-2 py-0.5 rounded border border-slate-700/50 hover:border-blue-500/30 transition-all hover:bg-slate-800 active:scale-95 block"
                  >
                    {feature}
                  </span>
                  
                  {/* Forensic Feature Tooltip */}
                  {hoveredFeature === feature && (
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 z-[60] animate-in fade-in zoom-in duration-150 pointer-events-none">
                      <div className="bg-slate-950 border border-blue-500/40 rounded-md p-2 shadow-2xl backdrop-blur-xl">
                        <div className="flex items-center space-x-1.5 mb-1 border-b border-slate-800 pb-1">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-2.5 w-2.5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                          </svg>
                          <span className="text-[8px] font-bold text-blue-400 uppercase tracking-widest">Significance</span>
                        </div>
                        <p className="text-[9px] leading-snug text-slate-300">
                          {getFeatureDescription(feature)}
                        </p>
                      </div>
                      <div className="w-2 h-2 bg-slate-950 border-r border-b border-blue-500/40 rotate-45 mx-auto -mt-1"></div>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <span className="text-[9px] text-slate-600 italic">No distinct features detected</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FaceDetailCard;
