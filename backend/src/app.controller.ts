import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppConfig } from './utils/environment/app-config';
import { activeProvider, isLlmConfigured } from './external-api/llm';

@ApiTags('health')
@Controller()
export class AppController {
  @Get()
  root() {
    return {
      type: 'SUCCESS',
      payload: {
        service: 'chatbot-platform-api',
        status: 'ok',
        docs: '/swagger',
      },
    };
  }

  @Get('health')
  health() {
    return {
      type: 'SUCCESS',
      payload: {
        status: 'ok',
        env: AppConfig.NODE_ENV,
        llmProvider: activeProvider(),
        llmConfigured: isLlmConfigured(),
        time: new Date().toISOString(),
      },
    };
  }
}
