import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GrokCompletionOptions {
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export class GrokService {
  private static readonly DEFAULT_TIMEOUT_MS = 20000;
  private static readonly DEFAULT_MAX_TOKENS = 500;
  private static readonly DEFAULT_TEMPERATURE = 0.3;

  public static async generateCompletion(options: GrokCompletionOptions): Promise<string> {
    const apiKey = env.XAI_API_KEY;
    const baseUrl = env.XAI_BASE_URL || 'https://api.groq.com/openai/v1';
    const model = env.XAI_MODEL || 'qwen/qwen3.8-27b';

    if (!apiKey) {
      logger.warn('[GrokService] No AI API key configured.');
      throw new Error('AI service is not configured with an API key.');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, options.timeoutMs || this.DEFAULT_TIMEOUT_MS);

    try {
      const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

      logger.info(`[GrokService] Sending request to ${endpoint} with model ${model}`);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: options.messages,
          max_tokens: options.maxTokens || this.DEFAULT_MAX_TOKENS,
          temperature: options.temperature || this.DEFAULT_TEMPERATURE,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text().catch(() => 'Unknown error');
        logger.error(`[GrokService] API request failed (${response.status}): ${errText}`);
        throw new Error(`AI API responded with status ${response.status}`);
      }

      const data = await response.json() as any;
      const reply = data?.choices?.[0]?.message?.content;

      if (!reply) {
        logger.warn('[GrokService] Empty response received from AI model.');
        throw new Error('Empty response received from AI service.');
      }

      return reply.trim();
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        logger.error('[GrokService] Request timed out.');
        throw new Error('AI request timed out. Please try again.');
      }
      logger.error(`[GrokService] Error calling AI service: ${err.message}`);
      throw err;
    }
  }
}
