export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** Provider-agnostic LLM error carrying a stable UPPER_SNAKE code + HTTP status. */
export class LlmError extends Error {
  constructor(
    public code: string,
    public statusCode = 502,
  ) {
    super(code);
    this.name = 'LlmError';
  }
}
