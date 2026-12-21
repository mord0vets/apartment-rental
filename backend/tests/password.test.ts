
import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/utils/password.js';

describe('Password utilities', () => {
  it('создаёт хеш пароля в формате scrypt', async () => {
    const hash = await hashPassword('password123');

    const parts = hash.split('$');

    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('scrypt');
    expect(parts[1]).toMatch(/^[0-9a-f]{32}$/);
    expect(parts[2]).toMatch(/^[0-9a-f]{128}$/);
  });

  it('создаёт разные хеши для одинакового пароля', async () => {
    const firstHash = await hashPassword('password123');
    const secondHash = await hashPassword('password123');

    expect(firstHash).not.toBe(secondHash);
  });

  it('подтверждает правильный пароль', async () => {
    const hash = await hashPassword('password123');

    const result = await verifyPassword('password123', hash);

    expect(result).toBe(true);
  });

  it('отклоняет неправильный пароль', async () => {
    const hash = await hashPassword('password123');

    const result = await verifyPassword('wrong-password', hash);

    expect(result).toBe(false);
  });

  it('отклоняет неправильную схему хеша', async () => {
    const result = await verifyPassword(
      'password123',
      'bcrypt$salt$hash',
    );

    expect(result).toBe(false);
  });

  it('отклоняет хеш без соли', async () => {
    const result = await verifyPassword(
      'password123',
      'scrypt$$abcdef',
    );

    expect(result).toBe(false);
  });

  it('отклоняет хеш без значения ключа', async () => {
    const result = await verifyPassword(
      'password123',
      'scrypt$abcdef$',
    );

    expect(result).toBe(false);
  });
});
