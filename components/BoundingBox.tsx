
import React from 'react';
import { FaceDetection } from '../types';

interface BoundingBoxProps {
  face: FaceDetection;
  containerWidth: number;
  containerHeight: number;
}

const BoundingBox: React.FC<BoundingBoxProps> = ({ face, containerWidth, containerHeight }) => {
  const [ymin, xmin, ymax, xmax] = face.box_2d;
  
  // Convert normalized 0-1000 to pixels
  const top = (ymin / 1000) * containerHeight;
  const left = (xmin / 1000) * containerWidth;
  const width = ((xmax - xmin) / 1000) * containerWidth;
  const height = ((ymax - ymin) / 1000) * containerHeight;

  const emotionColors: Record<string, string> = {
    happy: 'border-green-400 text-green-400',
    sad: 'border-blue-400 text-blue-400',
    angry: 'border-red-400 text-red-400',
    neutral: 'border-cyan-400 text-cyan-400',
    surprised: 'border-yellow-400 text-yellow-400'
  };

  const styleClass = emotionColors[face.attributes.emotion.toLowerCase()] || 'border-blue-400 text-blue-400';

  return (
    <div 
      className={`absolute border-2 rounded-sm transition-all duration-300 pointer-events-none ${styleClass}`}
      style={{ top, left, width, height, boxShadow: '0 0 15px currentColor' }}
    >
      <div className="absolute -top-6 left-0 flex space-x-1 whitespace-nowrap bg-black/60 px-1 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider backdrop-blur-md">
        <span>{face.attributes.emotion}</span>
        <span className="opacity-60">|</span>
        <span>{face.attributes.gender}</span>
        <span className="opacity-60">|</span>
        <span>{face.attributes.estimated_age}</span>
      </div>
      
      {/* Corner markers */}
      <div className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 -translate-x-[2px] -translate-y-[2px]"></div>
      <div className="absolute top-0 right-0 w-2 h-2 border-t-2 border-r-2 translate-x-[2px] -translate-y-[2px]"></div>
      <div className="absolute bottom-0 left-0 w-2 h-2 border-b-2 border-l-2 -translate-x-[2px] translate-y-[2px]"></div>
      <div className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 translate-x-[2px] translate-y-[2px]"></div>
    </div>
  );
};

export default BoundingBox;
