import axios, { AxiosError } from 'axios';
import type { HttpClient, HttpRequestOptions, HttpResponse } from './HttpClient';
import { TemporaryUnavailableError } from '../domain/errors';

export class AxiosHttpClient implements HttpClient {
  async request<T>(options: HttpRequestOptions): Promise<HttpResponse<T>> {
    try {
      const response = await axios.request<T>({
        method: options.method,
        url: options.url,
        headers: options.headers,
        data: options.data,
        timeout: options.timeoutMs
      });

      return {
        status: response.status,
        headers: response.headers as Record<string, string | string[]>,
        data: response.data
      };
    } catch (err) {
      const error = err as AxiosError;

      if (error.code === 'ECONNABORTED') {
        throw new TemporaryUnavailableError('Request to carrier API timed out');
      }

      throw error;
    }
  }
}

