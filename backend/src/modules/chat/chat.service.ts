import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Project, ProjectDocument } from '../../models/project.model';
import { Message, MessageDocument } from '../../models/message.model';
import { ProjectFile, FileDocument } from '../../models/file.model';
import {
  chatCompletion,
  chatCompletionStream,
  ChatMessage,
} from '../../external-api/openrouter.client';

const HISTORY_LIMIT = 20; // recent turns kept in context (performance)
const MAX_FILE_CONTEXT_CHARS = 8000; // cap injected file text

export class ChatDomainError extends Error {
  constructor(
    public code: string,
    public statusCode = 400,
  ) {
    super(code);
  }
}

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Project.name) private readonly projectModel: Model<ProjectDocument>,
    @InjectModel(Message.name) private readonly messageModel: Model<MessageDocument>,
    @InjectModel(ProjectFile.name) private readonly fileModel: Model<FileDocument>,
  ) {}

  private async ownedProject(userId: string, projectId: string): Promise<ProjectDocument> {
    if (!Types.ObjectId.isValid(projectId)) {
      throw new ChatDomainError('PROJECT_NOT_FOUND', 404);
    }
    const project = await this.projectModel.findOne({
      _id: new Types.ObjectId(projectId),
      userId: new Types.ObjectId(userId),
    });
    if (!project) throw new ChatDomainError('PROJECT_NOT_FOUND', 404);
    return project;
  }

  /** Builds the full messages array sent to the LLM. */
  private async buildContext(
    project: ProjectDocument,
    userText: string,
  ): Promise<ChatMessage[]> {
    const messages: ChatMessage[] = [];

    // 1. System prompt + associated reusable prompts.
    const systemParts = [project.systemPrompt, ...(project.prompts || [])]
      .map((p) => (p || '').trim())
      .filter(Boolean);
    if (systemParts.length) {
      messages.push({ role: 'system', content: systemParts.join('\n\n') });
    }

    // 2. Uploaded file context (good-to-have).
    const files = await this.fileModel
      .find({ projectId: project._id })
      .select('filename extractedText')
      .sort({ createdAt: 1 });
    if (files.length) {
      let blob = '';
      for (const f of files) {
        if (!f.extractedText) continue;
        blob += `\n\n### File: ${f.filename}\n${f.extractedText}`;
        if (blob.length > MAX_FILE_CONTEXT_CHARS) break;
      }
      blob = blob.slice(0, MAX_FILE_CONTEXT_CHARS).trim();
      if (blob) {
        messages.push({
          role: 'system',
          content: `Reference material uploaded to this project:${blob}`,
        });
      }
    }

    // 3. Recent conversation history (oldest → newest).
    const history = await this.messageModel
      .find({ projectId: project._id })
      .sort({ createdAt: -1 })
      .limit(HISTORY_LIMIT);
    history.reverse();
    for (const m of history) {
      if (m.role === 'system') continue;
      messages.push({ role: m.role, content: m.content });
    }

    // 4. The new user message.
    messages.push({ role: 'user', content: userText });
    return messages;
  }

  private async persist(
    project: ProjectDocument,
    userId: string,
    role: 'user' | 'assistant',
    content: string,
  ): Promise<MessageDocument> {
    return this.messageModel.create({
      projectId: project._id,
      userId: new Types.ObjectId(userId),
      role,
      content,
    });
  }

  async history(userId: string, projectId: string) {
    const project = await this.ownedProject(userId, projectId);
    const messages = await this.messageModel
      .find({ projectId: project._id })
      .sort({ createdAt: 1 });
    return messages.map((m) => ({
      id: m._id.toString(),
      role: m.role,
      content: m.content,
      createdAt: (m as any).createdAt,
    }));
  }

  /** Non-streaming send. Returns the assistant reply text. */
  async send(userId: string, projectId: string, text: string): Promise<string> {
    const message = (text || '').trim();
    if (!message) throw new ChatDomainError('MESSAGE_REQUIRED', 400);

    const project = await this.ownedProject(userId, projectId);
    const context = await this.buildContext(project, message);

    // Call the LLM first; only persist the exchange once it succeeds so a
    // failed turn never leaves an orphan user message in the history.
    const reply = await chatCompletion(context, project.modelName || undefined);
    await this.persist(project, userId, 'user', message);
    await this.persist(project, userId, 'assistant', reply);
    return reply;
  }

  /**
   * Streaming send. Emits tokens via `onToken`, persists both sides,
   * and returns the full reply. Validation happens before any streaming
   * so the controller can still send a clean error status.
   */
  async stream(
    userId: string,
    projectId: string,
    text: string,
    onToken: (token: string) => void,
  ): Promise<string> {
    const message = (text || '').trim();
    if (!message) throw new ChatDomainError('MESSAGE_REQUIRED', 400);

    const project = await this.ownedProject(userId, projectId);
    const context = await this.buildContext(project, message);

    const reply = await chatCompletionStream(
      context,
      onToken,
      project.modelName || undefined,
    );
    // Persist only after a successful stream (avoids orphan user messages).
    await this.persist(project, userId, 'user', message);
    await this.persist(project, userId, 'assistant', reply);
    return reply;
  }
}
