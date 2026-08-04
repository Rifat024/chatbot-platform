import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { ensureAuth } from '../../middlewares';
import { AppConfig } from '../../utils/environment/app-config';

/**
 * Route guard that enforces a valid JWT. Applied with `@UseGuards(AuthGuard)`.
 * On failure it throws the standard `{ type, payload }` envelope so error
 * responses look identical to service-level failures.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const error = ensureAuth(req);
    if (error) {
      throw new HttpException(
        { type: AppConfig.API_RESPONSE.FAILED, payload: error.payload },
        error.statusCode,
      );
    }
    return true;
  }
}
