import {
  usersTable,
  gymsTable,
  membershipsTable,
  sessionsTable,
  loginAttemptsTable,
} from '../db/schema.js';
import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { RegisterDto } from './dto/register.dto.js';
import { hash, verify } from '@node-rs/argon2';
import { db } from '../index.js';
import { LoginDto } from './dto/login.dto.js';

import { and, eq, ne, sql } from 'drizzle-orm';
import { hashToken, newToken } from './token.js';

@Injectable()
export class AuthService {
  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    const password_hash = await hash(dto.password);

    try {
      const result = await db.transaction(async (tx) => {
        const [user] = await tx
          .insert(usersTable)
          .values({ email, password_hash, name: dto.name })
          .returning({ id: usersTable.id, email: usersTable.email });

        const [gym] = await tx
          .insert(gymsTable)
          .values({
            name: dto.gymName,
            timezone: dto.timezone,
            contact_email: email,
          })
          .returning({ id: gymsTable.id, name: gymsTable.name });

        await tx.insert(membershipsTable).values({
          user_id: user.id,
          gym_id: gym.id,
          role: 'owner',
          status: 'active',
        });

        return { user, gym };
      });
      return result;
    } catch (err) {
      const code = (err as { cause?: { code?: string } }).cause?.code;
      if (code === '23505') {
        throw new ConflictException('This email already has an account');
      }
      throw err;
    }
  }

  async login(dto: LoginDto, userAgent: string | undefined) {
    const email = dto.email.toLowerCase().trim();

    // 1. Is this email waiting?
    const [attempt] = await db
      .select()
      .from(loginAttemptsTable)
      .where(eq(loginAttemptsTable.email, email));

    if (attempt?.locked_until && attempt.locked_until > new Date()) {
      throw new HttpException(
        'Too many attempts. Please wait 10 minutes, or reset your password.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const DUMMY_HASH = await hash('not-a-real-password');
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);

    const ok = await verify(user?.password_hash ?? DUMMY_HASH, dto.password);
    if (!user || !ok) {
      // 3. Wrong password, or no account → count + 1
      const [row] = await db
        .insert(loginAttemptsTable)
        .values({ email, failed_count: 1 })
        .onConflictDoUpdate({
          target: loginAttemptsTable.email,
          set: { failed_count: sql`${loginAttemptsTable.failed_count} + 1` },
        })
        .returning();

      if (row.failed_count >= 5) {
        await db
          .update(loginAttemptsTable)
          .set({
            failed_count: 0,
            locked_until: new Date(Date.now() + 10 * 60 * 1000),
          })
          .where(eq(loginAttemptsTable.email, email));
      }

      throw new UnauthorizedException('Email or password is wrong');
    }

    // 4. Correct password → forget the wrong tries
    await db
      .delete(loginAttemptsTable)
      .where(eq(loginAttemptsTable.email, email));

    const token = newToken();

    await db.insert(sessionsTable).values({
      token_hash: hashToken(token),
      user_id: user.id,
      remember_me: dto.rememberMe,
      user_agent: userAgent ?? null,
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    // 6. Return token and user
    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    };
  }

  async logout(sessionId: string) {
    await db.delete(sessionsTable).where(eq(sessionsTable.id, sessionId));
  }

  async logoutAll(userId: string, currentSessionId: string) {
    await db
      .delete(sessionsTable)
      .where(
        and(
          eq(sessionsTable.user_id, userId),
          ne(sessionsTable.id, currentSessionId),
        ),
      );
  }

  async listSessions(userId: string, currentSessionId: string) {
    const rows = await db
      .select({
        id: sessionsTable.id,
        user_agent: sessionsTable.user_agent,
        last_used_at: sessionsTable.last_used_at,
        created_at: sessionsTable.created_at,
      })
      .from(sessionsTable)
      .where(eq(sessionsTable.user_id, userId));

    return rows.map((s) => ({ ...s, current: s.id === currentSessionId }));
  }
}
