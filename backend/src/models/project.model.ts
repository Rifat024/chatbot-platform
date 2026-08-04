import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProjectDocument = HydratedDocument<Project>;

/**
 * A project (a.k.a. "agent"). Owned by a user, carries a system prompt plus a
 * list of reusable prompts, and picks the LLM model used for its chats.
 */
@Schema({ collection: 'projects', timestamps: true })
export class Project {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ default: '', trim: true })
  description: string;

  @Prop({ default: 'You are a helpful assistant.', trim: true })
  systemPrompt: string;

  @Prop({ type: [String], default: [] })
  prompts: string[];

  // Named `modelName` (not `model`) to avoid colliding with Mongoose
  // Document's built-in `.model()` method. Serialized to the API as `model`.
  @Prop({ default: '' })
  modelName: string;
}

export const ProjectSchema = SchemaFactory.createForClass(Project);
