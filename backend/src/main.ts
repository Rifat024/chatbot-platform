import 'reflect-metadata';

/**
 * Entry point. Env is loaded first (via AppConfig's dotenv side-effect),
 * then bootstrap is imported dynamically so all config is populated before
 * the Fastify app is assembled.
 */
async function main() {
  const { bootstrap } = await import('./bootstrap');
  await bootstrap();
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fatal boot error:', err);
  process.exit(1);
});
