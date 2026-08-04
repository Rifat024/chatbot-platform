import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type FileDocument = HydratedDocument<ProjectFile>;

/**
 * A file uploaded into a project. We extract and store its text so it can be
 * injected into the chat context (a lightweight equivalent of an LLM Files API).
 */
@Schema({ collection: 'files', timestamps: true })
export class ProjectFile {
  @Prop({ type: Types.ObjectId, ref: 'Project', required: true, index: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  filename: string;

  @Prop({ default: '' })
  mimeType: string;

  @Prop({ default: 0 })
  size: number;

  @Prop({ default: '' })
  extractedText: string;
}

export const ProjectFileSchema = SchemaFactory.createForClass(ProjectFile);
