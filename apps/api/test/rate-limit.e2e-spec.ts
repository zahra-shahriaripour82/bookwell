import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { FROM_OUR_SITE } from './helpers.js';
import { eq } from 'drizzle-orm';

import { AppModule } from '../src/app.module.js';
import { db } from '../src/index.js';
import { loginAttemptsTable } from '../src/db/schema.js';

describe('Login rate limiting (e2e)', () => {
  let app: INestApplication;
  const password = 'StrongPassword123';

  // a new email for every test, so tests never share a counter
  const newEmail = () => `rl+${Date.now()}${Math.random()}@test.com`;

  const register = (email: string) =>
    request(app.getHttpServer())
      .post('/auth/register')
      .set(FROM_OUR_SITE)
      .send({
        email,
        password,
        name: 'Sara',
        gymName: 'Test Gym',
        timezone: 'Europe/Stockholm',
      })
      .expect(201);

  const login = (email: string, pw: string) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set(FROM_OUR_SITE)
      .send({ email, password: pw, rememberMe: false });

  const wrongTimes = async (email: string, n: number) => {
    for (let i = 0; i < n; i++)
      await login(email, 'wrong-password').expect(401);
  };

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('5 wrong passwords → the right password gets 429', async () => {
    const email = newEmail();
    await register(email);

    // 1. How do I make it happen? 5 wrong passwords
    await wrongTimes(email, 5);

    // 2. What do I see? 429, even with the right password
    const res = await login(email, password).expect(429);
    expect(res.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('3 wrong passwords, then the right one → the row is deleted', async () => {
    const email = newEmail();
    await register(email);

    await wrongTimes(email, 3);

    await login(email, password).expect(200);

    const [row] = await db
      .select()
      .from(loginAttemptsTable)
      .where(eq(loginAttemptsTable.email, email));
    expect(row).toBeUndefined();
  });

  it('an email with no account → also gets 429 after 5 wrong tries', async () => {
    const email = newEmail();
    await wrongTimes(email, 5);

    const res = await login(email, password).expect(429);
    expect(res.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('the lock lasts 10 minutes, then the right password works again', async () => {
    const email = newEmail();
    await register(email);
    await wrongTimes(email, 5);

    // 1. the lock is about 10 minutes long
    const [row] = await db
      .select()
      .from(loginAttemptsTable)
      .where(eq(loginAttemptsTable.email, email));
    const minutes = (row.locked_until!.getTime() - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(9.9);
    expect(minutes).toBeLessThanOrEqual(10);

    // 2. the Day 5 time trick: pretend the 10 minutes are over (lock ended 1 second ago)
    await db
      .update(loginAttemptsTable)
      .set({ locked_until: new Date(Date.now() - 1000) })
      .where(eq(loginAttemptsTable.email, email));

    // 3. now the right password works again
    await login(email, password).expect(200);
  });
});
