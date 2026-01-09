
export interface EmotionScore {
  label: string;
  score: number;
}

export interface FaceDetection {
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0-1000
  label: string;
  attributes: {
    emotion: string; // Primary emotion or compound state
    emotion_nuances: string[]; // Detailed micro-expressions or subtle states
    emotion_breakdown: EmotionScore[]; // Numerical distribution of detected emotions
    emotionIntensity: number;
    emotion_context: string;
    estimated_age: number | string;
    gender: string;
    confidence: number;
    notable_features: string[];
  };
}

export interface DetectionResult {
  faces: FaceDetection[];
  scene_description: string;
}

export type AppMode = 'realtime' | 'upload';
