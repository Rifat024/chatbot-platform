import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { FilesService } from './files.service';
import { AuthGuard } from '../../commons/guards/auth.guard';
import { CurrentUserId } from '../../commons/decorators/current-user-id.decorator';
import { sendApiResponse, fail } from '../../commons/http-helpers/api-response';
import { logger } from '../../commons/utils/logger';

@ApiTags('files')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('projects/:id/files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  async upload(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Req() req: FastifyRequest,
    @Res() res: FastifyReply,
  ) {
    try {
      // @fastify/multipart: pull the first file part off the request.
      const part = await (req as any).file();
      if (!part) return sendApiResponse(res, fail('NO_FILE', 400));

      const buffer = await part.toBuffer();
      const result = await this.filesService.upload(userId, id, {
        filename: part.filename,
        mimeType: part.mimetype,
        buffer,
      });
      return sendApiResponse(res, result);
    } catch (err: any) {
      logger.error({ err: err?.message }, 'files.upload failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }

  @Get()
  async list(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Res() res: FastifyReply,
  ) {
    try {
      return sendApiResponse(res, await this.filesService.list(userId, id));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'files.list failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }

  @Delete(':fileId')
  async remove(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @Res() res: FastifyReply,
  ) {
    try {
      return sendApiResponse(res, await this.filesService.remove(userId, id, fileId));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'files.remove failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }
}
