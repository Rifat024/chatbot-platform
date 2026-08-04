import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Project, ProjectDocument } from '../../models/project.model';
import { Message, MessageDocument } from '../../models/message.model';
import { ProjectFile, FileDocument } from '../../models/file.model';
import { ok, fail, ServiceResult } from '../../commons/http-helpers/api-response';
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectModel(Project.name) private readonly projectModel: Model<ProjectDocument>,
    @InjectModel(Message.name) private readonly messageModel: Model<MessageDocument>,
    @InjectModel(ProjectFile.name) private readonly fileModel: Model<FileDocument>,
  ) {}

  private view(p: ProjectDocument) {
    return {
      id: p._id.toString(),
      name: p.name,
      description: p.description,
      systemPrompt: p.systemPrompt,
      prompts: p.prompts,
      model: p.modelName,
      createdAt: (p as any).createdAt,
      updatedAt: (p as any).updatedAt,
    };
  }

  async create(userId: string, dto: CreateProjectDto): Promise<ServiceResult> {
    const name = (dto.name || '').trim();
    if (!name) return fail('NAME_REQUIRED', 400);

    const project = await this.projectModel.create({
      userId: new Types.ObjectId(userId),
      name,
      description: (dto.description || '').trim(),
      systemPrompt: (dto.systemPrompt || 'You are a helpful assistant.').trim(),
      prompts: Array.isArray(dto.prompts) ? dto.prompts.filter(Boolean) : [],
      modelName: (dto.model || '').trim(),
    });
    return ok({ project: this.view(project) }, 201);
  }

  async list(userId: string): Promise<ServiceResult> {
    const projects = await this.projectModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ updatedAt: -1 });
    return ok({ projects: projects.map((p) => this.view(p)) });
  }

  /** Loads a project ensuring it belongs to the user. Returns null otherwise. */
  private async owned(userId: string, projectId: string): Promise<ProjectDocument | null> {
    if (!Types.ObjectId.isValid(projectId)) return null;
    return this.projectModel.findOne({
      _id: new Types.ObjectId(projectId),
      userId: new Types.ObjectId(userId),
    });
  }

  async getOne(userId: string, projectId: string): Promise<ServiceResult> {
    const project = await this.owned(userId, projectId);
    if (!project) return fail('PROJECT_NOT_FOUND', 404);
    return ok({ project: this.view(project) });
  }

  async update(userId: string, projectId: string, dto: UpdateProjectDto): Promise<ServiceResult> {
    const project = await this.owned(userId, projectId);
    if (!project) return fail('PROJECT_NOT_FOUND', 404);

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) return fail('NAME_REQUIRED', 400);
      project.name = name;
    }
    if (dto.description !== undefined) project.description = dto.description.trim();
    if (dto.systemPrompt !== undefined) project.systemPrompt = dto.systemPrompt.trim();
    if (dto.prompts !== undefined)
      project.prompts = Array.isArray(dto.prompts) ? dto.prompts.filter(Boolean) : [];
    if (dto.model !== undefined) project.modelName = dto.model.trim();

    await project.save();
    return ok({ project: this.view(project) });
  }

  async remove(userId: string, projectId: string): Promise<ServiceResult> {
    const project = await this.owned(userId, projectId);
    if (!project) return fail('PROJECT_NOT_FOUND', 404);

    const pid = new Types.ObjectId(projectId);
    await Promise.all([
      this.projectModel.deleteOne({ _id: pid }),
      this.messageModel.deleteMany({ projectId: pid }),
      this.fileModel.deleteMany({ projectId: pid }),
    ]);
    return ok({ deleted: true });
  }
}
