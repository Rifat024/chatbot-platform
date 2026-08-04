import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppConfig } from './utils/environment/app-config';
import { AppController } from './app.controller';
import { AuthModule } from './modules/auth/auth.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { ChatModule } from './modules/chat/chat.module';
import { FilesModule } from './modules/files/files.module';

@Module({
  imports: [
    MongooseModule.forRoot(AppConfig.MONGO_URI),
    AuthModule,
    ProjectsModule,
    ChatModule,
    FilesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
