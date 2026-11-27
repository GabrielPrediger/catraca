import { randomUUID } from 'crypto';

/** Gerador de IDs do projeto — UUID v4 nativo do Node, sem dependência externa. */
export function createId(): string {
  return randomUUID();
}
