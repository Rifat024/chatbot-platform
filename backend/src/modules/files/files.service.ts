import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Project, ProjectDocument } from '../../models/project.model';
import { ProjectFile, FileDocument } from '../../models/file.model';
import { ok, fail, ServiceResult } from '../../commons/http-helpers/api-response';
import { AppConfig } from '../../utils/environment/app-config';
import { logger } from '../../commons/utils/logger';

export interface UploadInput {
  filename: string;
  mimeType: string;
  buffer: Buffer;
}

@Injectable()
export class FilesService {
  constructor(
    @InjectModel(Project.name) private readonly projectModel: Model<ProjectDocument>,
    @InjectModel(ProjectFile.name) private readonly fileModel: Model<FileDocument>,
  ) {}

  private async ownedProject(userId: string, projectId: string): Promise<ProjectDocument | null> {
    if (!Types.ObjectId.isValid(projectId)) return null;
    return this.projectModel.findOne({
      _id: new Types.ObjectId(projectId),
      userId: new Types.ObjectId(userId),
    });
  }

  private view(f: FileDocument) {
    return {
      id: f._id.toString(),
      filename: f.filename,
      mimeType: f.mimeType,
      size: f.size,
      hasText: !!f.extractedText,
      createdAt: (f as any).createdAt,
    };
  }

  /** Extracts plain text from supported file types (text/*, pdf, json, md, csv). */
  private async extractText(input: UploadInput): Promise<string> {
    const mime = input.mimeType || '';
    const name = input.filename.toLowerCase();
    try {
      if (mime === 'application/pdf' || name.endsWith('.pdf')) {
        // Require the lib entry directly to avoid pdf-parse's debug wrapper.
        const pdfParse = require('pdf-parse/lib/pdf-parse.js');
        const parsed = await pdfParse(input.buffer);
        return (parsed.text || '').trim();
      }
      if (
        mime.startsWith('text/') ||
        mime === 'application/json' ||
        /\.(txt|md|csv|json|log)$/.test(name)
      ) {
        return input.buffer.toString('utf8').trim();
      }
    } catch (err: any) {
      logger.warn({ err: err?.message, file: input.filename }, 'file text extraction failed');
    }
    return '';
  }

  async upload(userId: string, projectId: string, input: UploadInput): Promise<ServiceResult> {
    const project = await this.ownedProject(userId, projectId);
    if (!project) return fail('PROJECT_NOT_FOUND', 404);

    if (!input || !input.buffer || input.buffer.length === 0) {
      return fail('NO_FILE', 400);
    }
    if (input.buffer.length > AppConfig.UPLOAD.MAX_BYTES) {
      return fail('FILE_TOO_LARGE', 413);
    }

    const extractedText = await this.extractText(input);

    const file = await this.fileModel.create({
      projectId: project._id,
      userId: new Types.ObjectId(userId),
      filename: input.filename || 'upload',
      mimeType: input.mimeType || 'application/octet-stream',
      size: input.buffer.length,
      extractedText,
    });

    return ok({ file: this.view(file) }, 201);
  }

  async list(userId: string, projectId: string): Promise<ServiceResult> {
    const project = await this.ownedProject(userId, projectId);
    if (!project) return fail('PROJECT_NOT_FOUND', 404);

    const files = await this.fileModel
      .find({ projectId: project._id })
      .sort({ createdAt: -1 });
    return ok({ files: files.map((f) => this.view(f)) });
  }

  async remove(userId: string, projectId: string, fileId: string): Promise<ServiceResult> {
    const project = await this.ownedProject(userId, projectId);
    if (!project) return fail('PROJECT_NOT_FOUND', 404);
    if (!Types.ObjectId.isValid(fileId)) return fail('FILE_NOT_FOUND', 404);

    const result = await this.fileModel.deleteOne({
      _id: new Types.ObjectId(fileId),
      projectId: project._id,
    });
    if (result.deletedCount === 0) return fail('FILE_NOT_FOUND', 404);
    return ok({ deleted: true });
  }
}
