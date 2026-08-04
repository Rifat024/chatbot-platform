import Anthropic from '@anthropic-ai/sdk';
import { AppConfig } from '../utils/environment/app-config';
import { logger } from '../commons/utils/logger';
import { ChatMessage, LlmError } from './llm.types';

function getClient(): Anthropic {
  if (!AppConfig.ANTHROPIC.API_KEY) throw new LlmError('LLM_NOT_CONFIGURED', 503);
  return new Anthropic({ apiKey: AppConfig.ANTHROPIC.API_KEY });
}

/**
 * The Anthropic Messages API takes the system prompt as a top-level field and
 * only user/assistant turns in `messages`. Our context uses one or more
 * `system` entries, so collapse them into a single system string here.
 */
function split(messages: ChatMessage[]): {
  system: string;
  msgs: { role: 'user' | 'assistant'; content: string }[];
} {
  const system: string[] = [];
  const msgs: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const m of messages) {
    if (m.role === 'system') system.push(m.content);
    else msgs.push({ role: m.role, content: m.content });
  }
  return { system: system.join('\n\n'), msgs };
}

function mapError(err: any): LlmError {
  if (err instanceof LlmError) return err;
  const status = err?.status;
  logger.error(
    { status, err: err?.error || err?.message },
    'anthropic request failed',
  );
  if (status === 401) return new LlmError('LLM_AUTH_ERROR', 502);
  return new LlmError('LLM_UPSTREAM_ERROR', 502);
}

export async function chatCompletion(
  messages: ChatMessage[],
  model?: string,
): Promise<string> {
  const client = getClient();
  const { system, msgs } = split(messages);
  try {
    const resp = await client.messages.create({
      model: model || AppConfig.ANTHROPIC.MODEL,
      max_tokens: AppConfig.ANTHROPIC.MAX_TOKENS,
      system: system || undefined,
      messages: msgs,
    });
    const text = resp.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
    if (!text) throw new LlmError('LLM_EMPTY_RESPONSE', 502);
    return text;
  } catch (err) {
    throw mapError(err);
  }
}

export async function chatCompletionStream(
  messages: ChatMessage[],
  onToken: (token: string) => void,
  model?: string,
): Promise<string> {
  const client = getClient();
  const { system, msgs } = split(messages);
  let full = '';
  try {
    const stream = client.messages.stream({
      model: model || AppConfig.ANTHROPIC.MODEL,
      max_tokens: AppConfig.ANTHROPIC.MAX_TOKENS,
      system: system || undefined,
      messages: msgs,
    });
    stream.on('text', (delta: string) => {
      full += delta;
      onToken(delta);
    });
    await stream.finalMessage();
    return full;
  } catch (err) {
    throw mapError(err);
  }
}
