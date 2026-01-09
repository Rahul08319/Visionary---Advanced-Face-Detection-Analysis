
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AppMode, DetectionResult } from './types';
import { analyzeFaces } from './services/geminiService';
import BoundingBox from './components/BoundingBox';
import FaceDetailCard from './components/FaceDetailCard';
import { GoogleGenAI } from "@google/genai";

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>('realtime');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('visionary-theme') as 'dark' | 'light') || 'dark';
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [isLive, setIsLive] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  const [lastAnalysisTime, setLastAnalysisTime] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fpsRef = useRef({ lastTime: performance.now(), frames: 0 });

  // UI Performance Monitor (FPS Counter)
  useEffect(() => {
    let animationFrameId: number;
    
    const updateFps = () => {
      const now = performance.now();
      fpsRef.current.frames++;
      
      if (now >= fpsRef.current.lastTime + 1000) {
        setFps(Math.round((fpsRef.current.frames * 1000) / (now - fpsRef.current.lastTime)));
        fpsRef.current.lastTime = now;
        fpsRef.current.frames = 0;
      }
      
      animationFrameId = requestAnimationFrame(updateFps);
    };
    
    animationFrameId = requestAnimationFrame(updateFps);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  // Persist theme choice
  useEffect(() => {
    localStorage.setItem('visionary-theme', theme);
  }, [theme]);

  // Generate App Logo using AI
  useEffect(() => {
    const generateLogo = async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: {
            parts: [{ text: "A sleek, professional, high-tech AI logo featuring a stylized minimalist glowing eye icon, cybernetic aesthetic, neon blue and white highlights, flat vector style, dark background." }],
          },
          config: {
            imageConfig: { aspectRatio: "1:1" }
          }
        });
        
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            setLogoUrl(`data:image/png;base64,${part.inlineData.data}`);
            break;
          }
        }
      } catch (err) {
        console.error("Failed to generate logo:", err);
      }
    };
    generateLogo();
  }, []);

  // Media Stream Setup
  useEffect(() => {
    if (mode === 'realtime' && isLive) {
      const startCamera = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } 
          });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        } catch (err) {
          console.error("Error accessing webcam:", err);
          alert("Could not access camera. Please check permissions.");
          setIsLive(false);
        }
      };
      startCamera();
    } else {
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
    }
  }, [mode, isLive]);

  // Responsive Container Tracking
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height
        });
      }
    });
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const processFrame = useCallback(async () => {
    if (isProcessing) return;
    
    let base64Image = '';
    const startTime = performance.now();
    
    if (mode === 'realtime') {
      if (!videoRef.current || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const video = videoRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        base64Image = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
      }
    } else if (imagePreview) {
      base64Image = imagePreview.split(',')[1];
    }

    if (!base64Image) return;

    setIsProcessing(true);
    try {
      const data = await analyzeFaces(base64Image);
      setResult(data);
      setLastAnalysisTime(performance.now() - startTime);
    } catch (err) {
      console.error("Detection error:", err);
    } finally {
      setIsProcessing(false);
    }
  }, [mode, imagePreview, isProcessing]);

  // Periodic Scan Interval
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (mode === 'realtime' && isLive) {
      interval = setInterval(() => {
        if (!isProcessing) processFrame();
      }, 5000); 
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [mode, isLive, isProcessing, processFrame]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
        setResult(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const exportJSON = () => {
    if (!result) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(result, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `visionary_export_${Date.now()}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const exportCSV = () => {
    if (!result) return;
    const headers = ["Target_ID", "Emotion", "Intensity", "Age", "Gender", "Confidence", "Features"];
    const rows = result.faces.map((f, i) => [
      i + 1,
      f.attributes.emotion,
      f.attributes.emotionIntensity,
      f.attributes.estimated_age,
      f.attributes.gender,
      f.attributes.confidence,
      `"${f.attributes.notable_features.join(', ')}"`
    ]);
    
    let csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n"
      + rows.map(e => e.join(",")).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `visionary_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  const isDark = theme === 'dark';

  return (
    <div className={`min-h-screen flex flex-col p-4 md:p-8 transition-colors duration-500 ${isDark ? 'bg-[#020617] text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div className="flex items-center gap-4">
          <div className={`w-14 h-14 rounded-xl flex items-center justify-center overflow-hidden shadow-lg transition-all hover:scale-105 active:scale-95 cursor-pointer ${isDark ? 'bg-slate-900 border-slate-800 shadow-blue-500/10' : 'bg-white border-slate-200 shadow-blue-500/5'}`}>
            {logoUrl ? (
              <img src={logoUrl} alt="Visionary AI Logo" className="w-full h-full object-cover animate-in fade-in zoom-in duration-1000" />
            ) : (
              <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            )}
          </div>
          <div>
            <h1 className="text-4xl font-black tracking-tighter text-blue-500 hover:brightness-110 transition-all select-none">
              VISIONARY<span className={isDark ? 'text-white' : 'text-slate-900'}>.AI</span>
            </h1>
            <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-[10px] font-bold tracking-[0.2em] uppercase`}>ADVANCED BIOMETRIC CORE</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-4">
          {/* Theme Toggle Button */}
          <button 
            onClick={toggleTheme}
            className={`p-2.5 rounded-xl border transition-all shadow-sm ${isDark ? 'bg-slate-900 border-slate-800 text-amber-400 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            title={`Switch to ${isDark ? 'Light' : 'Dark'} Mode`}
          >
            {isDark ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
              </svg>
            )}
          </button>

          <div className={`flex p-1 rounded-xl border shadow-inner transition-colors ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-200 border-slate-300'}`}>
            <button 
              onClick={() => { setMode('realtime'); setResult(null); setImagePreview(null); }}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${mode === 'realtime' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'}`}
            >
              REAL-TIME
            </button>
            <button 
              onClick={() => { setMode('upload'); setResult(null); setIsLive(false); }}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${mode === 'upload' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'}`}
            >
              UPLOAD
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 flex flex-col space-y-4">
          <div 
            ref={containerRef}
            className={`relative aspect-video glass-morphism rounded-2xl overflow-hidden border-2 shadow-2xl flex items-center justify-center group transition-colors ${isDark ? 'border-slate-800/50' : 'border-slate-200/50 bg-white/40'}`}
          >
            {isProcessing && (
              <div className="scanner-line"></div>
            )}

            {mode === 'realtime' ? (
              <>
                {!isLive ? (
                  <div className="flex flex-col items-center space-y-4 text-center p-8">
                    <div className={`w-20 h-20 rounded-full flex items-center justify-center border animate-pulse transition-colors ${isDark ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' : 'bg-blue-50 text-blue-600 border-blue-200'}`}>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">Webcam Ready</h3>
                      <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} max-w-xs`}>Initialize real-time biometric scanning by clicking the button below.</p>
                    </div>
                    <button 
                      onClick={() => setIsLive(true)}
                      className="px-8 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition-all shadow-xl shadow-blue-600/20 active:scale-95"
                    >
                      ACTIVATE SENSORS
                    </button>
                  </div>
                ) : (
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    muted 
                    className={`w-full h-full object-cover grayscale-[0.3] brightness-90 contrast-110 ${isDark ? '' : 'brightness-105 grayscale-0'}`}
                  />
                )}
              </>
            ) : (
              <>
                {imagePreview ? (
                  <img src={imagePreview} className="w-full h-full object-contain" alt="Upload Preview" />
                ) : (
                  <div className="flex flex-col items-center space-y-4 text-center p-8">
                    <div className={`w-20 h-20 rounded-full flex items-center justify-center border transition-colors ${isDark ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                    </div>
                    <label className="cursor-pointer">
                      <span className={`px-8 py-3 font-bold rounded-xl transition-all border inline-block ${isDark ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700' : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200 shadow-sm'}`}>
                        SELECT IMAGE FILE
                      </span>
                      <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                    </label>
                    <p className="text-slate-500 text-xs">JPEG, PNG or WEBP up to 10MB</p>
                  </div>
                )}
              </>
            )}

            {result?.faces?.map((face, idx) => (
              <BoundingBox 
                key={idx} 
                face={face} 
                containerWidth={dimensions.width} 
                containerHeight={dimensions.height} 
              />
            ))}

            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className={`flex justify-between items-center p-4 rounded-xl border transition-colors ${isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
             <div className="flex items-center space-x-3">
               <div className={`w-3 h-3 rounded-full ${isProcessing ? 'bg-amber-500 animate-pulse' : 'bg-green-500'}`}></div>
               <span className={`text-xs font-bold tracking-widest uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                 SYSTEM STATUS: {isProcessing ? 'ANALYZING...' : 'READY'}
               </span>
             </div>
             
             <div className="flex items-center space-x-2">
               {mode === 'upload' && imagePreview && !isProcessing && (
                 <button 
                  onClick={processFrame}
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg transition-all shadow-md shadow-blue-500/10"
                 >
                   RUN ANALYSIS
                 </button>
               )}
               
               {mode === 'realtime' && isLive && (
                 <button 
                  onClick={() => setIsLive(false)}
                  className={`px-6 py-2 text-xs font-bold rounded-lg transition-all border ${isDark ? 'bg-red-600/20 hover:bg-red-600/30 text-red-400 border-red-900/50' : 'bg-red-50 hover:bg-red-100 text-red-600 border-red-200'}`}
                 >
                   DISABLE CAMERA
                 </button>
               )}
             </div>
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col space-y-6">
          <div className={`glass-morphism rounded-2xl p-6 border flex flex-col transition-colors ${isDark ? 'border-slate-800' : 'border-slate-200 bg-white/60'}`}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold flex items-center">
                <span className="w-1 h-5 bg-blue-500 rounded-full mr-3"></span>
                SESSION LOG
              </h2>
              {result && (
                <div className="flex space-x-2">
                  <button 
                    onClick={exportJSON}
                    className={`p-1.5 rounded border transition-all group ${isDark ? 'hover:bg-blue-500/20 border-slate-800 hover:border-blue-500/50' : 'hover:bg-blue-50 border-slate-200 hover:border-blue-300'}`}
                    title="Export JSON"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isDark ? 'text-slate-400 group-hover:text-blue-400' : 'text-slate-500 group-hover:text-blue-600'}`} viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </button>
                  <button 
                    onClick={exportCSV}
                    className={`p-1.5 rounded border transition-all group ${isDark ? 'hover:bg-blue-500/20 border-slate-800 hover:border-blue-500/50' : 'hover:bg-blue-50 border-slate-200 hover:border-blue-300'}`}
                    title="Export CSV"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isDark ? 'text-slate-400 group-hover:text-blue-400' : 'text-slate-500 group-hover:text-blue-600'}`} viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm5 6a1 1 0 10-2 0v3.586l-1.293-1.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V8z" clipRule="evenodd" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
            
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
              {result ? (
                <>
                  <p className={`text-sm italic mb-4 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    "{result.scene_description}"
                  </p>
                  
                  {result.faces.length > 0 ? (
                    result.faces.map((face, idx) => (
                      <FaceDetailCard key={idx} face={face} index={idx} />
                    ))
                  ) : (
                    <div className="text-center py-12 text-slate-500">
                      <p className="text-sm">No faces detected in current frame.</p>
                    </div>
                  )}
                </>
              ) : (
                <div className={`text-center py-20 text-slate-500 border border-dashed rounded-xl ${isDark ? 'border-slate-800' : 'border-slate-300'}`}>
                  <p className="text-sm">Initiate scan to see biometric data.</p>
                </div>
              )}
            </div>
          </div>

          {result && result.faces.length > 0 && (
            <div className="grid grid-cols-2 gap-4">
              <div className={`p-4 rounded-xl border transition-colors ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Targets Found</p>
                <p className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{result.faces.length}</p>
              </div>
              <div className={`p-4 rounded-xl border transition-colors ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Avg Confidence</p>
                <p className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {(result.faces.reduce((acc, f) => acc + f.attributes.confidence, 0) / result.faces.length * 100).toFixed(0)}%
                </p>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className={`mt-8 pt-8 border-t flex flex-col md:flex-row justify-between items-center text-slate-500 text-[10px] tracking-widest font-bold uppercase transition-colors ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
        <div className="flex space-x-6 mb-4 md:mb-0">
          <span className="flex items-center">
            <span className={`w-1.5 h-1.5 rounded-full mr-2 ${fps > 45 ? 'bg-green-500' : fps > 20 ? 'bg-amber-500' : 'bg-red-500'} animate-pulse`}></span>
            RENDER: {fps} FPS
          </span>
          <span className="flex items-center">
            SCAN LATENCY: {lastAnalysisTime ? `${Math.round(lastAnalysisTime)}ms` : 'N/A'}
          </span>
          <span>ENGINE: GEMINI-3-PRO</span>
        </div>
        <div>
          © 2024 VISIONARY SYSTEMS GLOBAL • CORE V2.5
        </div>
      </footer>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(15, 23, 42, 0.1);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #3b82f6;
          border-radius: 10px;
        }
      `}</style>
    </div>
  );
};

export default App;
