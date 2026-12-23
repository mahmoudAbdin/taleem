import request from 'supertest';
import { startApp, type TestApp } from './support/app.js';

describe('API conventions (e2e)', () => {
  let t: TestApp;
  let app: TestApp['app'];
  beforeAll(async () => {
    t = await startApp();
    app = t.app;
  });
  afterAll(() => t?.stop());

  it('GET /health answers outside the /api prefix', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('serves the OpenAPI contract at /api/docs-json', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    expect(res.body.info.title).toBe('Taleem API');
    expect(res.body.paths['/health']).toBeDefined();
    const signUp = res.body.paths['/api/v1/auth/sign-up'].post;
    expect(signUp.requestBody.content['application/json'].schema).toBeDefined();
    expect(
      signUp.responses['201'].content['application/json'].schema.properties
        .user,
    ).toBeDefined();
  });

  it('allows the configured web origin through CORS', () => {
    return request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'http://localhost:3000')
      .expect('Access-Control-Allow-Origin', 'http://localhost:3000');
  });
});
