import * as dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

/**
 * Reads an env var. In production a missing value throws (fail loud);
 * in development it falls back to `devDefault` so the app still boots.
 */
function required(key: string, devDefault?: string): string {
  const value = process.env[key];
  if (value !== undefined && value !== '') return value;
  if (!isProd && devDefault !== undefined) return devDefault;
  throw new Error(`Missing required environment variable: ${key}`);
}

function optional(key: string, fallback = ''): string {
  const value = process.env[key];
  return value === undefined || value === '' ? fallback : value;
}

export type ApiResultType = 'SUCCESS' | 'FAILED';

export const AppConfig = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  IS_PROD: isProd,
  PORT: parseInt(optional('PORT', '4000'), 10),

  MONGO_URI: required('MONGO_URI', 'mongodb://127.0.0.1:27017/chatbot_platform'),

  SECRET_KEY_ACCESS_TOKEN: required(
    'SECRET_KEY_ACCESS_TOKEN',
    'dev_insecure_secret_change_me',
  ),
  ACCESS_TOKEN_TTL: optional('ACCESS_TOKEN_TTL', '2d'),

  FRONTEND_URL: optional('FRONTEND_URL', 'http://localhost:5173'),

  // Provider selector: explicit LLM_PROVIDER wins, else auto-detect from keys.
  LLM_PROVIDER: (optional('LLM_PROVIDER') ||
    (optional('ANTHROPIC_API_KEY') ? 'anthropic' : 'openrouter')) as
    | 'anthropic'
    | 'openrouter',

  ANTHROPIC: {
    API_KEY: optional('ANTHROPIC_API_KEY'),
    MODEL: optional('ANTHROPIC_MODEL', 'claude-sonnet-4-6'),
    MAX_TOKENS: parseInt(optional('ANTHROPIC_MAX_TOKENS', '1024'), 10),
  },

  OPENROUTER: {
    API_KEY: optional('OPENROUTER_API_KEY'),
    MODEL: optional('OPENROUTER_MODEL', 'meta-llama/llama-3.3-70b-instruct:free'),
    BASE_URL: optional('OPENROUTER_BASE_URL', 'https://openrouter.ai/api/v1'),
  },

  UPLOAD: {
    MAX_BYTES: parseInt(optional('MAX_UPLOAD_BYTES', '10485760'), 10),
  },

  API_RESPONSE: {
    SUCCESS: 'SUCCESS' as ApiResultType,
    FAILED: 'FAILED' as ApiResultType,
  },
};
