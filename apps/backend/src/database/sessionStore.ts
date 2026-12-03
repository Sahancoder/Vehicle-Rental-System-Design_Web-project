import session from 'express-session';
import { prisma } from './prisma.js';

/**
 * Persistent SQLite-backed express-session store via Prisma ORM.
 * Avoids native C++ sqlite3 build issues on Windows while persisting sessions across restarts.
 */
export class PrismaSessionStore extends session.Store {
  private readonly defaultTtlMs: number;

  constructor(defaultTtlMs = 86400000) {
    super();
    this.defaultTtlMs = defaultTtlMs;
  }

  get(sid: string, callback: (err?: unknown, session?: session.SessionData | null) => void): void {
    prisma.session
      .findUnique({ where: { sid } })
      .then((record) => {
        if (!record) {
          return callback(null, null);
        }
        if (record.expiresAt.getTime() <= Date.now()) {
          prisma.session.delete({ where: { sid } }).catch(() => undefined);
          return callback(null, null);
        }
        try {
          const parsed = JSON.parse(record.data) as session.SessionData;
          return callback(null, parsed);
        } catch {
          return callback(null, null);
        }
      })
      .catch((err) => callback(err));
  }

  set(sid: string, sess: session.SessionData, callback?: (err?: unknown) => void): void {
    const expiresAt = sess.cookie?.expires
      ? new Date(sess.cookie.expires)
      : new Date(Date.now() + (sess.cookie?.originalMaxAge || this.defaultTtlMs));

    const data = JSON.stringify(sess);

    prisma.session
      .upsert({
        where: { sid },
        update: { data, expiresAt },
        create: { sid, data, expiresAt },
      })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  }

  destroy(sid: string, callback?: (err?: unknown) => void): void {
    prisma.session
      .deleteMany({ where: { sid } })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  }

  touch(sid: string, sess: session.SessionData, callback?: (err?: unknown) => void): void {
    const expiresAt = sess.cookie?.expires
      ? new Date(sess.cookie.expires)
      : new Date(Date.now() + (sess.cookie?.originalMaxAge || this.defaultTtlMs));

    prisma.session
      .updateMany({ where: { sid }, data: { expiresAt } })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  }

  async pruneExpired(): Promise<void> {
    await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } }).catch(() => undefined);
  }
}
