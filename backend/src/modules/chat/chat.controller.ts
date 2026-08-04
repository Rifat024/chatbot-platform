import { Body, Controller, Get, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { ChatService, ChatDomainError } from './chat.service';
import { SendMessageDto } from './dto/chat.dto';
import { LlmError } from '../../external-api/llm';
import { AuthGuard } from '../../commons/guards/auth.guard';
import { CurrentUserId } from '../../commons/decorators/current-user-id.decorator';
import { ok, fail, sendApiResponse } from '../../commons/http-helpers/api-response';
import { logger } from '../../commons/utils/logger';
import { AppConfig } from '../../utils/environment/app-config';

function errCode(err: any): { code: string; status: number } {
  if (err instanceof ChatDomainError) return { code: err.code, status: err.statusCode };
  if (err instanceof LlmError) return { code: err.code, status: err.statusCode };
  return { code: 'UNEXPECTED_ERROR', status: 500 };
}

@ApiTags('chat')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('projects/:id')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('messages')
  async history(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Res() res: FastifyReply,
  ) {
    try {
      const messages = await this.chatService.history(userId, id);
      return sendApiResponse(res, ok({ messages }));
    } catch (err: any) {
      const { code, status } = errCode(err);
      if (status === 500) logger.error({ err: err?.message }, 'chat.history failed');
      return sendApiResponse(res, fail(code, status));
    }
  }

  /** Non-streaming chat. Returns the full assistant reply in one response. */
  @Post('chat')
  async chat(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Body() body: SendMessageDto,
    @Res() res: FastifyReply,
  ) {
    try {
      const reply = await this.chatService.send(userId, id, body?.message);
      return sendApiResponse(res, ok({ reply }));
    } catch (err: any) {
      const { code, status } = errCode(err);
      if (status === 500) logger.error({ err: err?.message }, 'chat.chat failed');
      return sendApiResponse(res, fail(code, status));
    }
  }

  /**
   * Streaming chat over SSE. The frontend consumes this with fetch()+reader.
   * Frames: {type:'token',token} … then {type:'done',content} or {type:'error',error}.
   */
  @Post('chat/stream')
  async stream(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Body() body: SendMessageDto,
    @Req() req: FastifyRequest,
    @Res() res: FastifyReply,
  ) {
    let started = false;
    const raw = res.raw;

    // Hijacking the reply for SSE bypasses Fastify's CORS onSend hook, so the
    // browser would reject the response for missing CORS headers. Echo them here.
    const origin =
      (req.headers.origin as string) || AppConfig.FRONTEND_URL.split(',')[0]?.trim();

    const start = () => {
      if (started) return;
      started = true;
      res.hijack(); // tell Fastify we own the socket now
      raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
      });
    };
    const send = (obj: unknown) => raw.write(`data: ${JSON.stringify(obj)}\n\n`);

    try {
      const full = await this.chatService.stream(userId, id, body?.message, (token) => {
        start();
        send({ type: 'token', token });
      });
      start();
      send({ type: 'done', content: full });
      raw.end();
    } catch (err: any) {
      const { code, status } = errCode(err);
      if (status === 500) logger.error({ err: err?.message }, 'chat.stream failed');
      if (!started) {
        return sendApiResponse(res, fail(code, status));
      }
      send({ type: 'error', error: code });
      raw.end();
    }
  }
}
