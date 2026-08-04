/** Maps backend UPPER_SNAKE error codes to human-friendly messages. */
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL: 'Please enter a valid email address.',
  WEAK_PASSWORD: 'Password must be at least 6 characters.',
  EMAIL_TAKEN: 'An account with this email already exists.',
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  MISSING_TOKEN: 'Please sign in to continue.',
  INVALID_TOKEN: 'Your session has expired. Please sign in again.',
  NAME_REQUIRED: 'A name is required.',
  MESSAGE_REQUIRED: 'Type a message first.',
  PROJECT_NOT_FOUND: 'Project not found.',
  FILE_NOT_FOUND: 'File not found.',
  NO_FILE: 'No file was selected.',
  FILE_TOO_LARGE: 'That file is too large.',
  LLM_NOT_CONFIGURED: 'The AI provider is not configured. Add an OpenRouter API key.',
  LLM_UPSTREAM_ERROR: 'The AI service failed to respond. Please try again.',
  LLM_EMPTY_RESPONSE: 'The AI returned an empty response. Please try again.',
  NETWORK_ERROR: 'Cannot reach the server. Is the API running?',
  UNEXPECTED_ERROR: 'Something went wrong. Please try again.',
};

export function friendlyError(code?: string | null): string {
  if (!code) return MESSAGES.UNEXPECTED_ERROR;
  return MESSAGES[code] || code;
}
