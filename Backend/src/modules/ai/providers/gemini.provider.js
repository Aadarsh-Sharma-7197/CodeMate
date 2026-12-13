import { GoogleGenAI } from "@google/genai";
import { env } from "../../../config/env.js";
import { AppError } from "../../../errors/AppError.js";

export class AiUnavailableError extends AppError {
  constructor(message = "AI Mate is currently unavailable") {
    super(message, 503, "AI_UNAVAILABLE");
  }
}

export class GeminiProvider {
  constructor(config = env) {
    this.apiKey = config.AI_API_KEY;
    this.model = config.AI_MODEL || "gemini-2.5-flash";
    this.client = this.apiKey ? new GoogleGenAI({ apiKey: this.apiKey }) : null;
  }

  _ensureConfigured() {
    if (!this.client) {
      throw new AiUnavailableError(
        "AI Mate is not configured. Set AI_API_KEY in Backend/.env to enable Gemini."
      );
    }
  }

  async *generateStream({ systemInstruction, contents, maxOutputTokens, signal }) {
    this._ensureConfigured();
    try {
      const responseStream = await this.client.models.generateContentStream({
        model: this.model,
        contents,
        config: {
          systemInstruction,
          maxOutputTokens,
          temperature: 0.3,
        },
      });

      for await (const chunk of responseStream) {
        if (signal?.aborted) {
          break;
        }
        const text = chunk?.text || "";
        if (text) {
          yield { text, usageMetadata: chunk?.usageMetadata || null };
        }
      }
    } catch (err) {
      if (signal?.aborted) return;
      throw new AiUnavailableError(err?.message || "AI provider request failed");
    }
  }

  async generate({ systemInstruction, contents, maxOutputTokens, responseMimeType }) {
    this._ensureConfigured();
    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents,
        config: {
          systemInstruction,
          maxOutputTokens,
          temperature: 0.2,
          ...(responseMimeType ? { responseMimeType } : {}),
        },
      });
      return {
        text: response?.text || "",
        usageMetadata: response?.usageMetadata || null,
      };
    } catch (err) {
      throw new AiUnavailableError(err?.message || "AI provider request failed");
    }
  }
}

let testProviderOverride = null;

export function setAiProviderForTests(provider) {
  testProviderOverride = provider;
}

export function getAiProvider() {
  if (testProviderOverride) return testProviderOverride;
  return new GeminiProvider();
}
