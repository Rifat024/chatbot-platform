import axios from 'axios';
import { AppConfig } from '../utils/environment/app-config';
import { logger } from '../commons/utils/logger';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export class OpenRouterError extends Error {
  constructor(
    message: string,
    public statusCode = 502,
  ) {
    super(message);
    this.name = 'OpenRouterError';
  }
}

function assertConfigured() {
  if (!AppConfig.OPENROUTER.API_KEY) {
    throw new OpenRouterError('LLM_NOT_CONFIGURED', 503);
  }
}

function headers() {
  return {
    Authorization: `Bearer ${AppConfig.OPENROUTER.API_KEY}`,
    'Content-Type': 'application/json',
    // Optional attribution headers recommended by OpenRouter.
    'HTTP-Referer': AppConfig.FRONTEND_URL,
    'X-Title': 'Chatbot Platform',
  };
}

/**
 * Non-streaming chat completion. Returns the assistant's reply text.
 */
export async function chatCompletion(
  messages: ChatMessage[],
  model?: string,
): Promise<string> {
  assertConfigured();
  try {
    const { data } = await axios.post(
      `${AppConfig.OPENROUTER.BASE_URL}/chat/completions`,
      { model: model || AppConfig.OPENROUTER.MODEL, messages },
      { headers: headers(), timeout: 60_000 },
    );
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new OpenRouterError('LLM_EMPTY_RESPONSE', 502);
    return content;
  } catch (err: any) {
    if (err instanceof OpenRouterError) throw err;
    const status = err?.response?.status;
    logger.error(
      { status, err: err?.response?.data || err?.message },
      'openrouter.chatCompletion failed',
    );
    throw new OpenRouterError('LLM_UPSTREAM_ERROR', 502);
  }
}

/**
 * Streaming chat completion. Invokes `onToken` for each delta chunk.
 * Parses the OpenAI-compatible SSE frames OpenRouter emits.
 */
export async function chatCompletionStream(
  messages: ChatMessage[],
  onToken: (token: string) => void,
  model?: string,
): Promise<string> {
  assertConfigured();
  let full = '';
  try {
    const response = await axios.post(
      `${AppConfig.OPENROUTER.BASE_URL}/chat/completions`,
      { model: model || AppConfig.OPENROUTER.MODEL, messages, stream: true },
      { headers: headers(), responseType: 'stream', timeout: 120_000 },
    );

    await new Promise<void>((resolve, reject) => {
      let buffer = '';
      response.data.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice('data:'.length).trim();
          if (payload === '[DONE]') continue;
          try {
            const json = JSON.parse(payload);
            const token = json?.choices?.[0]?.delta?.content;
            if (token) {
              full += token;
              onToken(token);
            }
          } catch {
            /* ignore keep-alive / partial frames */
          }
        }
      });
      response.data.on('end', resolve);
      response.data.on('error', reject);
    });

    return full;
  } catch (err: any) {
    if (err instanceof OpenRouterError) throw err;
    logger.error(
      { err: err?.response?.data || err?.message },
      'openrouter.chatCompletionStream failed',
    );
    throw new OpenRouterError('LLM_UPSTREAM_ERROR', 502);
  }
}
