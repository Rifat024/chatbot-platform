import { FastifyReply } from 'fastify';
import { AppConfig, ApiResultType } from '../../utils/environment/app-config';

/**
 * The single response envelope used across the whole API: `{ type, payload }`.
 * `type` is 'SUCCESS' | 'FAILED'. On failure, `payload` is a stable
 * UPPER_SNAKE error code the frontend can match on.
 */
export interface ServiceResult<T = any> {
  type: ApiResultType;
  payload: T;
  statusCode?: number;
}

export function ok<T>(payload: T, statusCode = 200): ServiceResult<T> {
  return { type: AppConfig.API_RESPONSE.SUCCESS, payload, statusCode };
}

export function fail<T = string>(payload: T, statusCode = 400): ServiceResult<T> {
  return { type: AppConfig.API_RESPONSE.FAILED, payload, statusCode };
}

export function isOk(result: ServiceResult): boolean {
  return result.type === AppConfig.API_RESPONSE.SUCCESS;
}

export function sendApiResponse(res: FastifyReply, result: ServiceResult) {
  const status =
    result.statusCode ?? (isOk(result) ? 200 : 400);
  return res.status(status).send({ type: result.type, payload: result.payload });
}
