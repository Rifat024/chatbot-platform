import { Body, Controller, Get, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FastifyReply } from 'fastify';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto } from './dto/auth.dto';
import { sendApiResponse, fail } from '../../commons/http-helpers/api-response';
import { AuthGuard } from '../../commons/guards/auth.guard';
import { CurrentUserId } from '../../commons/decorators/current-user-id.decorator';
import { logger } from '../../commons/utils/logger';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() body: RegisterDto, @Res() res: FastifyReply) {
    try {
      return sendApiResponse(res, await this.authService.register(body));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'auth.register handler failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }

  @Post('login')
  async login(@Body() body: LoginDto, @Res() res: FastifyReply) {
    try {
      return sendApiResponse(res, await this.authService.login(body));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'auth.login handler failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  async me(@CurrentUserId() userId: string, @Res() res: FastifyReply) {
    try {
      return sendApiResponse(res, await this.authService.me(userId));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'auth.me handler failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }
}
