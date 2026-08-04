import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FastifyReply } from 'fastify';
import { ProjectsService } from './projects.service';
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import { AuthGuard } from '../../commons/guards/auth.guard';
import { CurrentUserId } from '../../commons/decorators/current-user-id.decorator';
import { sendApiResponse, fail } from '../../commons/http-helpers/api-response';
import { logger } from '../../commons/utils/logger';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  async create(
    @CurrentUserId() userId: string,
    @Body() body: CreateProjectDto,
    @Res() res: FastifyReply,
  ) {
    try {
      return sendApiResponse(res, await this.projectsService.create(userId, body));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'projects.create failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }

  @Get()
  async list(@CurrentUserId() userId: string, @Res() res: FastifyReply) {
    try {
      return sendApiResponse(res, await this.projectsService.list(userId));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'projects.list failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }

  @Get(':id')
  async getOne(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Res() res: FastifyReply,
  ) {
    try {
      return sendApiResponse(res, await this.projectsService.getOne(userId, id));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'projects.getOne failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }

  @Patch(':id')
  async update(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Body() body: UpdateProjectDto,
    @Res() res: FastifyReply,
  ) {
    try {
      return sendApiResponse(res, await this.projectsService.update(userId, id, body));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'projects.update failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }

  @Delete(':id')
  async remove(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Res() res: FastifyReply,
  ) {
    try {
      return sendApiResponse(res, await this.projectsService.remove(userId, id));
    } catch (err: any) {
      logger.error({ err: err?.message }, 'projects.remove failed');
      return sendApiResponse(res, fail('UNEXPECTED_ERROR', 500));
    }
  }
}
