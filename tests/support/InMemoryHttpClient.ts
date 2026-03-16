import type { HttpClient, HttpRequestOptions, HttpResponse } from '../../src/http/HttpClient';

type Matcher = (options: HttpRequestOptions) => boolean;

interface StubbedResponse {
  matcher: Matcher;
  response?: HttpResponse<unknown>;
  error?: unknown;
}

export class InMemoryHttpClient implements HttpClient {
  private stubs: StubbedResponse[] = [];

  addStub(matcher: Matcher, response: HttpResponse<unknown>): void {
    this.stubs.push({ matcher, response });
  }

  addErrorStub(matcher: Matcher, error: unknown): void {
    this.stubs.push({ matcher, error });
  }

  async request<T>(options: HttpRequestOptions): Promise<HttpResponse<T>> {
    const stub = this.stubs.find((s) => s.matcher(options));

    if (!stub) {
      throw new Error(`No stubbed response for request: ${options.method} ${options.url}`);
    }

    if (stub.error) {
      throw stub.error;
    }

    return stub.response as HttpResponse<T>;
  }
}

