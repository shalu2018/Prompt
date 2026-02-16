
import { GoogleGenAI, Type, GenerateContentResponse, Modality } from "@google/genai";
import { Spirit } from "../types";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  /**
   * Generates a unique creature based on location and environment.
   */
  async discoverSpirit(lat: number, lng: number, locality: string): Promise<Spirit> {
    const prompt = `Create a unique Pokémon-like 'Spirit' that would inhabit this location: ${locality} (Coordinates: ${lat}, ${lng}). 
    Think about the climate, history, and local landmarks. 
    Return the spirit's details as a JSON object.`;

    const response = await this.ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            type: { type: Type.STRING, description: 'One or two elemental types' },
            rarity: { type: Type.STRING, enum: ['Common', 'Rare', 'Legendary', 'Mythical'] },
            description: { type: Type.STRING },
            stats: {
              type: Type.OBJECT,
              properties: {
                hp: { type: Type.INTEGER },
                attack: { type: Type.INTEGER },
                defense: { type: Type.INTEGER },
                speed: { type: Type.INTEGER }
              },
              required: ['hp', 'attack', 'defense', 'speed']
            }
          },
          required: ['name', 'type', 'rarity', 'description', 'stats']
        }
      }
    });

    const spiritData = JSON.parse(response.text || '{}');
    
    // Generate an image for the spirit
    const imageUrl = await this.generateSpiritImage(spiritData.name, spiritData.description);

    return {
      id: Math.random().toString(36).substr(2, 9),
      ...spiritData,
      imageUrl,
      capturedAt: Date.now(),
      location: { lat, lng, locality }
    };
  }

  private async generateSpiritImage(name: string, description: string): Promise<string> {
    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { text: `A high-quality 2D digital art illustration of a creature named ${name}. Description: ${description}. Concept: Modern monster collection game art, clean lines, vibrant colors, white background.` }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1"
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    // Fallback to placeholder if image fails
    return `https://picsum.photos/seed/${name}/400/400`;
  }

  async processBattleTurn(playerSpirit: Spirit, enemySpirit: Spirit, playerAction: string): Promise<{ log: string, damage: number, nextHealth: number, vfx: string }> {
    const prompt = `Simulate one turn of a high-stakes battle between the player's spirit ${playerSpirit.name} (Type: ${playerSpirit.type}) and a wild ${enemySpirit.name} (Type: ${enemySpirit.type}).
    The player commands: "${playerAction}".
    
    Consider elemental advantages/disadvantages. 
    Provide a cinematic, 2-sentence description.
    Include a 'vfx' hint: 'shake', 'flash-red', 'flash-blue', or 'impact'.
    
    Return as JSON.`;

    const response = await this.ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            log: { type: Type.STRING, description: "A dramatic narration." },
            damage: { type: Type.NUMBER, description: "Numeric damage dealt." },
            nextHealth: { type: Type.NUMBER, description: "Estimated HP." },
            vfx: { type: Type.STRING, enum: ['shake', 'flash-red', 'flash-blue', 'impact'] }
          },
          required: ['log', 'damage', 'nextHealth', 'vfx']
        }
      }
    });

    return JSON.parse(response.text || '{}');
  }

  /**
   * Narrates a text string using Gemini TTS.
   */
  async narrateLog(text: string): Promise<string> {
    const response = await this.ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Narrate this battle event with intensity: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Charon' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || '';
  }

  /**
   * Connect to the Live API for voice interaction with a Spirit
   */
  async createSpiritLink(spirit: Spirit, callbacks: any) {
    return this.ai.live.connect({
      model: 'gemini-2.5-flash-native-audio-preview-12-2025',
      callbacks,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: `You are ${spirit.name}, a spirit found in ${spirit.location.locality}. 
        You are wise, mysterious, and talkative. Your type is ${spirit.type}. 
        Interact with your master in character. Keep responses brief and atmospheric.
        You can respond to commands like "How are you?", "Tell me about yourself", or "Let's train".`
      }
    });
  }
}
