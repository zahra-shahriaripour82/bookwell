import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';

// Tests for the CSRF guard, one per row of the test plan (ADR-004).
// We send POST /auth/login with a valid body for an account that doesn't exist:
// - the guard says NO  → 415 or 403
// - the guard says YES → login runs and answers 401 (wrong email or password)
describe('CSRF guard (e2e, ADR-004)', () => {
  let app: INestApplication;
  const server = () => app.getHttpServer();
  const body = {
    email: `nobody+${Date.now()}@test.com`,
    password: 'wrong-password',
    rememberMe: false,
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  // ---------- the test plan ----------

  it('row 1: JSON from our site → passes the guard (login answers 401)', async () => {
    await request(server())
      .post('/auth/login')
      .set('Origin', 'http://localhost:3000')
      .send(body)
      .expect(401);
  });

  it('row 2: text/plain from our site → 415', async () => {
    await request(server())
      .post('/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('Content-Type', 'text/plain')
      .send('hello')
      .expect(415);
  });

  it('row 3: JSON from evil.com → 403', async () => {
    await request(server())
      .post('/auth/login')
      .set('Origin', 'https://evil.com')
      .send(body) // .send(object) sets Content-Type: application/json by itself
      .expect(403);
  });

  it('row 4: no Origin and no Referer → 403', async () => {
    await request(server()).post('/auth/login').send(body).expect(403);
  });

  it('row 5: GET from evil.com → not checked', async () => {
    await request(server())
      .get('/health')
      .set('Origin', 'https://evil.com')
      .expect(200);
  });

  // ---------- Content-Type details ----------

  it('JSON with charset → passes the guard', async () => {
    await request(server())
      .post('/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('Content-Type', 'application/json; charset=utf-8')
      .send(JSON.stringify(body))
      .expect(401);
  });

  it('an HTML form post from our site → 415', async () => {
    await request(server())
      .post('/auth/login')
      .set('Origin', 'http://localhost:3000')
      .type('form')
      .send(body)
      .expect(415);
  });

  // ---------- Origin details ----------

  it('a look-alike origin (ours + .evil.com) → 403', async () => {
    await request(server())
      .post('/auth/login')
      .set('Origin', 'http://localhost:3000.evil.com')
      .send(body)
      .expect(403);
  });

  it('Origin "null" → 403', async () => {
    await request(server())
      .post('/auth/login')
      .set('Origin', 'null')
      .send(body)
      .expect(403);
  });

  // ---------- Referer fallback (no Origin) ----------

  it('no Origin, Referer from our site → passes the guard', async () => {
    await request(server())
      .post('/auth/login')
      .set('Referer', 'http://localhost:3000/login')
      .send(body)
      .expect(401);
  });

  it('no Origin, Referer from evil.com → 403', async () => {
    await request(server())
      .post('/auth/login')
      .set('Referer', 'https://evil.com/page')
      .send(body)
      .expect(403);
  });

  it('no Origin, Referer is not an address → 403 (not 500)', async () => {
    await request(server())
      .post('/auth/login')
      .set('Referer', 'hello')
      .send(body)
      .expect(403);
  });
});
