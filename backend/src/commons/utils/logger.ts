/* Minimal structured logger — keeps dependencies light while giving
 * consistent, greppable output. Swap for pino/winston without touching call sites. */
type Meta = Record<string, unknown>;

function line(level: string, meta: Meta | string, msg?: string): string {
  const time = new Date().toISOString();
  if (typeof meta === 'string') return `${time} ${level} ${meta}`;
  const context = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${time} ${level} ${msg ?? ''}${context}`;
}

export const logger = {
  info: (meta: Meta | string, msg?: string) =>
    console.log(line('INFO ', meta, msg)),
  warn: (meta: Meta | string, msg?: string) =>
    console.warn(line('WARN ', meta, msg)),
  error: (meta: Meta | string, msg?: string) =>
    console.error(line('ERROR', meta, msg)),
};
