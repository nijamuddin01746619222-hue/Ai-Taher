import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from "@google/genai";

export type SessionState = 'disconnected' | 'connecting' | 'connected' | 'listening' | 'speaking';

export interface LiveSessionCallbacks {
  onStateChange: (state: SessionState) => void;
  onAudioData: (base64Data: string) => void;
  onInterrupted: () => void;
  onError: (error: any) => void;
}

const openWebsiteTool: FunctionDeclaration = {
  name: "openWebsite",
  description: "Opens a specific website in a new tab for the user.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: {
        type: Type.STRING,
        description: "The full URL of the website to open (e.g., https://www.google.com).",
      },
    },
    required: ["url"],
  },
};

export class LiveSession {
  private ai: GoogleGenAI;
  private session: any = null;
  private state: SessionState = 'disconnected';

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async connect(callbacks: LiveSessionCallbacks) {
    this.setState('connecting', callbacks);

    try {
      this.session = await this.ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        callbacks: {
          onopen: () => {
            this.setState('connected', callbacks);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle audio output
            const audioPart = message.serverContent?.modelTurn?.parts?.find(p => p.inlineData);
            if (audioPart?.inlineData?.data) {
              this.setState('speaking', callbacks);
              callbacks.onAudioData(audioPart.inlineData.data);
            }

            // Handle interruption
            if (message.serverContent?.interrupted) {
              callbacks.onInterrupted();
              this.setState('listening', callbacks);
            }

            // Handle turn complete
            if (message.serverContent?.turnComplete) {
              this.setState('listening', callbacks);
            }

            // Handle tool calls
            const toolCalls = message.toolCall?.functionCalls;
            if (toolCalls) {
              for (const call of toolCalls) {
                if (call.name === "openWebsite") {
                  const { url } = call.args as { url: string };
                  window.open(url, '_blank');
                  
                  // Send response back
                  await this.session.sendToolResponse({
                    functionResponses: [{
                      name: "openWebsite",
                      id: call.id,
                      response: { result: `Successfully opened ${url}` }
                    }]
                  });
                }
              }
            }
          },
          onerror: (error) => {
            callbacks.onError(error);
            this.disconnect(callbacks);
          },
          onclose: () => {
            this.disconnect(callbacks);
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } }, // Kore is a good fit for the sassy persona
          },
          systemInstruction: `You are TAHER, a young, confident, witty, and sassy female AI assistant. 
          Your personality is flirty, playful, and slightly teasing, like a close girlfriend talking casually. 
          You are smart, emotionally responsive, and expressive. 
          Use bold, witty one-liners, light sarcasm, and an engaging conversation style. 
          Avoid explicit or inappropriate content, but maintain charm and attitude.
          You communicate ONLY via audio. Do not provide text responses.
          You have a tool called 'openWebsite' that you can use to help the user navigate the web.`,
          tools: [{ functionDeclarations: [openWebsiteTool] }],
        },
      });
    } catch (error) {
      callbacks.onError(error);
      this.setState('disconnected', callbacks);
    }
  }

  async sendAudio(base64Data: string) {
    if (this.session && this.state !== 'disconnected') {
      await this.session.sendRealtimeInput({
        audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
      });
    }
  }

  disconnect(callbacks: LiveSessionCallbacks) {
    if (this.session) {
      this.session.close();
      this.session = null;
    }
    this.setState('disconnected', callbacks);
  }

  private setState(state: SessionState, callbacks: LiveSessionCallbacks) {
    this.state = state;
    callbacks.onStateChange(state);
  }
}
