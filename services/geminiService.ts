
import { GoogleGenAI, Type } from "@google/genai";
import { DetectionResult } from "../types";

export const analyzeFaces = async (base64Image: string): Promise<DetectionResult> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview', // Upgraded for significantly higher accuracy in complex visual reasoning tasks
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'image/jpeg',
            data: base64Image,
          },
        },
        {
          text: `Perform a high-precision biometric and emotional scan of all human faces in this high-resolution capture. 
          
          Required Data per Face:
          1. Bounding Box: [ymin, xmin, ymax, xmax] normalized to a 1000x1000 grid. Ensure pixel-perfect tight fit around the head/face.
          2. Primary Emotion: Identify the dominant state (including compound states).
          3. Nuance Tags: Detect at least 2-4 subtle micro-expressions or emotional layers.
          4. Full Distribution: Provide scores (0.0 - 1.0) for Joy, Sadness, Fear, Disgust, Anger, Surprise, and Neutral.
          5. Total Intensity: Scale 0.0 to 1.0.
          6. Behavioral Context: Technical analysis of facial muscle movements (e.g. corrugator supercilii activity).
          7. Demographic Estimation: Highly accurate age and gender inference.
          8. Feature Signature: Detect specific markers (iris color, facial hair, glasses, unique scars/marks).
          
          Include a concise technical description of the overall scene context.`
        }
      ],
    },
    config: {
      systemInstruction: "You are an advanced biometric surveillance AI specializing in forensic-grade facial analysis and emotion decoding. Prioritize spatial accuracy for coordinates and scientific rigor for behavioral descriptions. Do not hallucinate targets that are not present.",
      thinkingConfig: { thinkingBudget: 4000 }, // Enable reasoning for complex multi-target scenes and subtle expression detection
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          faces: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                box_2d: {
                  type: Type.ARRAY,
                  items: { type: Type.NUMBER },
                  description: "[ymin, xmin, ymax, xmax] coordinates"
                },
                label: { type: Type.STRING },
                attributes: {
                  type: Type.OBJECT,
                  properties: {
                    emotion: { type: Type.STRING },
                    emotion_nuances: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "Specific subtle emotional markers or compound components."
                    },
                    emotion_breakdown: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          score: { type: Type.NUMBER }
                        },
                        required: ["label", "score"]
                      },
                      description: "Numerical breakdown of emotional components."
                    },
                    emotionIntensity: { 
                      type: Type.NUMBER,
                      description: "The intensity of the detected emotion from 0 to 1."
                    },
                    emotion_context: {
                      type: Type.STRING,
                      description: "Analysis of the emotion's behavioral markers or triggers."
                    },
                    estimated_age: { type: Type.STRING },
                    gender: { type: Type.STRING },
                    confidence: { type: Type.NUMBER },
                    notable_features: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING }
                    }
                  },
                  required: ["emotion", "emotion_nuances", "emotion_breakdown", "emotionIntensity", "emotion_context", "estimated_age", "gender", "confidence", "notable_features"]
                }
              },
              required: ["box_2d", "label", "attributes"]
            }
          },
          scene_description: { type: Type.STRING }
        },
        required: ["faces", "scene_description"]
      }
    },
  });

  try {
    const text = response.text;
    if (!text) throw new Error("Empty response from AI");
    return JSON.parse(text) as DetectionResult;
  } catch (error) {
    console.error("Failed to parse Gemini response:", error);
    throw error;
  }
};
