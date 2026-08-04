import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Project, ProjectSchema } from '../../models/project.model';
import { Message, MessageSchema } from '../../models/message.model';
import { ProjectFile, ProjectFileSchema } from '../../models/file.model';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Project.name, schema: ProjectSchema },
      { name: Message.name, schema: MessageSchema },
      { name: ProjectFile.name, schema: ProjectFileSchema },
    ]),
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService],
})
export class ProjectsModule {}
