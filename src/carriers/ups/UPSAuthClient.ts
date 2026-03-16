import { z } from 'zod';
import type { HttpClient } from '../../http/HttpClient';
import type { AppConfig } from '../../config';
import { Carrier } from '../../domain/types';
import { AuthError, BadResponseError } from '../../domain/errors';
import type { Logger } from '../../logging/Logger';

const upsOAuthResponseSchema = z.object({
  token_type: z.string(),
  issued_at: z.string().optional(),
  client_id: z.string().optional(),
  access_token: z.string(),
  expires_in: z.number()
});

type UpsOAuthResponse = z.infer<typeof upsOAuthResponseSchema>;

interface CachedToken {
  token: string;
  expiresAt: number;
}

export class UPSAuthClient {
  private readonly httpClient: HttpClient;
  private readonly config: AppConfig;
  private readonly logger?: Logger;
  private cache: CachedToken | null = null;

  constructor(httpClient: HttpClient, config: AppConfig, logger?: Logger) {
    this.httpClient = httpClient;
    this.config = config;
    this.logger = logger;
  }

  async getAccessToken(): Promise<string> {
    if (this.cache && Date.now() < this.cache.expiresAt) {
      return this.cache.token;
    }

    this.logger?.info('Fetching new UPS OAuth token');

    const authHeader = Buffer.from(
      `${this.config.UPS_CLIENT_ID}:${this.config.UPS_CLIENT_SECRET}`
    ).toString('base64');

    const response = await this.httpClient.request<unknown>({
      method: 'POST',
      url: this.config.UPS_OAUTH_URL,
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: 'grant_type=client_credentials'
    });

    if (response.status !== 200) {
      throw new AuthError('UPS OAuth request failed', {
        httpStatus: response.status,
        carrier: Carrier.UPS,
        raw: response.data
      });
    }

    const parsed = upsOAuthResponseSchema.safeParse(response.data);

    if (!parsed.success) {
      throw new BadResponseError('UPS OAuth response was not in the expected format', {
        carrier: Carrier.UPS,
        httpStatus: response.status,
        raw: response.data
      });
    }

    const body: UpsOAuthResponse = parsed.data;
    const safetyWindowSeconds = 60;
    const expiresAt = Date.now() + (body.expires_in - safetyWindowSeconds) * 1000;

    this.cache = {
      token: body.access_token,
      expiresAt
    };

    return body.access_token;
  }
}

