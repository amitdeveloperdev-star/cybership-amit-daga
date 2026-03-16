import { z } from 'zod';

const configSchema = z.object({
  UPS_CLIENT_ID: z.string().min(1),
  UPS_CLIENT_SECRET: z.string().min(1),
  UPS_ACCOUNT_NUMBER: z.string().min(1),
  UPS_OAUTH_URL: z.string().url(),
  UPS_BASE_URL: z.string().url(),
  UPS_TIMEOUT_MS: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : 10000))
    .pipe(z.number().int().positive()),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).optional().default('info')
});

export type AppConfig = z.infer<typeof configSchema>;

let cachedConfig: AppConfig | null = null;

export function loadConfig(): AppConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const result = configSchema.safeParse(process.env);

  if (!result.success) {
    throw new Error(`Invalid configuration: ${result.error.message}`);
  }

  cachedConfig = result.data;
  return cachedConfig;
}

