import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import fastifyHelmet from '@fastify/helmet';
import fastifyCors from '@fastify/cors';
import fastifyCompress from '@fastify/compress';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyMultipart from '@fastify/multipart';
import { AppModule } from './app.module';
import { AppConfig } from './utils/environment/app-config';
import { sanitizeMongoOperators } from './commons/security/mongo-sanitize';
import { logger } from './commons/utils/logger';

function buildAllowedOrigins(): string[] {
  return AppConfig.FRONTEND_URL.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ bodyLimit: AppConfig.UPLOAD.MAX_BYTES + 1024 * 1024 }),
    { rawBody: true },
  );

  await app.register(fastifyHelmet as any, { contentSecurityPolicy: false });

  await app.register(fastifyRateLimit as any, {
    global: true,
    max: 200,
    timeWindow: '1 minute',
    skipOnError: true,
  });

  await app.register(fastifyCors as any, {
    origin: buildAllowedOrigins(),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // Compress everything except SSE streams.
  await app.register(fastifyCompress as any, {
    customTypes: /^(?!text\/event-stream).+/,
  });

  await app.register(fastifyMultipart as any, {
    limits: { fileSize: AppConfig.UPLOAD.MAX_BYTES },
  });

  // Strip Mongo operators from bodies/params (NoSQL injection guard).
  const instance = app.getHttpAdapter().getInstance();
  instance.addHook('preValidation', (req: any, _reply: any, done: any) => {
    if (req.body) sanitizeMongoOperators(req.body);
    if (req.query) sanitizeMongoOperators(req.query);
    if (req.params) sanitizeMongoOperators(req.params);
    done();
  });

  // Swagger (disabled in production unless explicitly enabled).
  if (!AppConfig.IS_PROD || process.env.ENABLE_SWAGGER === 'true') {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Chatbot Platform API')
        .setDescription('Auth, projects/agents, chat, and file uploads.')
        .setVersion('1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('swagger', app, doc);
  }

  await app.listen(AppConfig.PORT, '0.0.0.0');
  logger.info(
    { port: AppConfig.PORT, env: AppConfig.NODE_ENV },
    `API listening on http://localhost:${AppConfig.PORT} (docs at /swagger)`,
  );
}
