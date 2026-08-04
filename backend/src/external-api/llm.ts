import { AppConfig } from '../utils/environment/app-config';
import { ChatMessage, LlmError } from './llm.types';
import * as anthropic from './anthropic.client';
import * as openrouter from './openrouter.client';

export { ChatMessage, LlmError };

/** The provider currently selected via config. */
export function activeProvider(): 'anthropic' | 'openrouter' {
  return AppConfig.LLM_PROVIDER;
}

/** Whether the selected provider has an API key configured. */
export function isLlmConfigured(): boolean {
  return activeProvider() === 'anthropic'
    ? !!AppConfig.ANTHROPIC.API_KEY
    : !!AppConfig.OPENROUTER.API_KEY;
}

/** Non-streaming completion routed to the active provider. */
export function chatCompletion(
  messages: ChatMessage[],
  model?: string,
): Promise<string> {
  return activeProvider() === 'anthropic'
    ? anthropic.chatCompletion(messages, model)
    : openrouter.chatCompletion(messages, model);
}

/** Streaming completion routed to the active provider. */
export function chatCompletionStream(
  messages: ChatMessage[],
  onToken: (token: string) => void,
  model?: string,
): Promise<string> {
  return activeProvider() === 'anthropic'
    ? anthropic.chatCompletionStream(messages, onToken, model)
    : openrouter.chatCompletionStream(messages, onToken, model);
}
