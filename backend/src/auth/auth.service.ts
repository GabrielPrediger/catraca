import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createId } from '../db/id';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { DatabaseService } from '../db/database.service';
import { SessionUser } from './auth.types';

const COOKIE_NAME = 'catraca_session';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

type UserRow = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: 'PARTICIPANT' | 'ORGANIZER';
};

@Injectable()
export class AuthService {
  constructor(private readonly db: DatabaseService) {}

  private secret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET não configurado');
    }
    return secret;
  }

  cookieName() {
    return COOKIE_NAME;
  }

  cookieOptions() {
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      maxAge: SEVEN_DAYS_MS,
      secure: process.env.NODE_ENV === 'production',
    };
  }

  async signup(name: string, email: string, password: string) {
    const { rows } = await this.db.query<UserRow>('SELECT id FROM users WHERE email = $1', [
      email,
    ]);
    if (rows[0]) {
      throw new ConflictException('E-mail já cadastrado');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const id = createId();
    await this.db.query(
      'INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
      [id, name, email, passwordHash, 'PARTICIPANT'],
    );
    return this.issueToken({ id, role: 'PARTICIPANT', email });
  }

  async login(email: string, password: string) {
    const { rows } = await this.db.query<UserRow>('SELECT * FROM users WHERE email = $1', [
      email,
    ]);
    const user = rows[0];
    if (!user) {
      throw new UnauthorizedException('Credenciais inválidas');
    }
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      throw new UnauthorizedException('Credenciais inválidas');
    }
    return this.issueToken({ id: user.id, role: user.role, email: user.email });
  }

  private issueToken(user: { id: string; role: string; email: string }) {
    const token = jwt.sign({ sub: user.id, role: user.role, email: user.email }, this.secret(), {
      expiresIn: '7d',
    });
    return { token, user: { id: user.id, role: user.role, email: user.email } };
  }

  verify(token: string): SessionUser {
    const payload = jwt.verify(token, this.secret()) as jwt.JwtPayload;
    return { id: payload.sub as string, role: payload.role, email: payload.email };
  }
}
