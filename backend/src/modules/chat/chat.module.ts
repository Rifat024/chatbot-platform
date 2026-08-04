import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Project, ProjectSchema } from '../../models/project.model';
import { Message, MessageSchema } from '../../models/message.model';
import { ProjectFile, ProjectFileSchema } from '../../models/file.model';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Project.name, schema: ProjectSchema },
      { name: Message.name, schema: MessageSchema },
      { name: ProjectFile.name, schema: ProjectFileSchema },
    ]),
  ],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
