import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_CODE_ERROR_MESSAGE,
  normalizeUsername,
  validateLoginForm,
  validateRegistration,
  mapProfileToSafeUser,
} from './auth';
import { filterVisibleChapters } from '../services/supabaseDb';
import type { Chapter } from '../data/novels';

test('normalizeUsername strips @ and lowercases', () => {
  assert.equal(normalizeUsername('  @Penulis_Baru '), 'penulis_baru');
});

test('ADMIN_CODE_ERROR_MESSAGE is strictly neutral without hints', () => {
  assert.equal(ADMIN_CODE_ERROR_MESSAGE, 'Kode akses tidak valid.');
});

test('validateLoginForm validates email and password presence', () => {
  const invalid = validateLoginForm({ email: 'bukan-email', password: '' });
  assert.ok(invalid.email);
  assert.ok(invalid.password);

  const valid = validateLoginForm({ email: 'member@contoh.id', password: 'secret' });
  assert.deepEqual(valid, {});
});

test('validateRegistration enforces member fields cleanly', () => {
  const invalid = validateRegistration({
    fullName: 'A',
    username: 'A!',
    email: 'invalid',
    password: '123',
  });
  assert.ok(invalid.fullName);
  assert.ok(invalid.username);
  assert.ok(invalid.email);
  assert.ok(invalid.password);

  const valid = validateRegistration({
    fullName: 'Dina Larasati',
    username: 'dina_laras',
    email: 'dina@contoh.id',
    password: 'password123',
  });
  assert.deepEqual(valid, {});
});

test('mapProfileToSafeUser defaults unknown roles to member and preserves admin', () => {
  const member = mapProfileToSafeUser({
    id: 'u-1',
    email: 'a@b.id',
    fullName: 'Andi',
    username: 'andi',
    role: 'superuser',
  });
  assert.equal(member.role, 'member');

  const admin = mapProfileToSafeUser({
    id: 'u-2',
    email: 'editor@b.id',
    fullName: 'Editor',
    username: 'editor',
    role: 'admin',
  });
  assert.equal(admin.role, 'admin');
});

test('filterVisibleChapters hides draft chapters from guests and other members but shows to author and admin', () => {
  const chapters: Chapter[] = [
    {
      id: 'c1',
      chapterNumber: 1,
      title: 'Terbit',
      releaseDate: '2026-12-01',
      likes: 0,
      content: ['Paragraf'],
      isDraft: false,
    },
    {
      id: 'c2',
      chapterNumber: 2,
      title: 'Rahasia Draf',
      releaseDate: '2026-12-02',
      likes: 0,
      content: ['Draf'],
      isDraft: true,
    },
  ];

  // Guest
  assert.deepEqual(
    filterVisibleChapters(chapters, null, 'author-1', 'penulis').map((c) => c.id),
    ['c1']
  );

  // Another member
  assert.deepEqual(
    filterVisibleChapters(
      chapters,
      { id: 'other-2', username: 'pembaca', role: 'member' },
      'author-1',
      'penulis'
    ).map((c) => c.id),
    ['c1']
  );

  // Author
  assert.deepEqual(
    filterVisibleChapters(
      chapters,
      { id: 'author-1', username: 'penulis', role: 'member' },
      'author-1',
      'penulis'
    ).map((c) => c.id),
    ['c1', 'c2']
  );

  // Admin
  assert.deepEqual(
    filterVisibleChapters(
      chapters,
      { id: 'admin-9', username: 'tim_limena', role: 'admin' },
      'author-1',
      'penulis'
    ).map((c) => c.id),
    ['c1', 'c2']
  );
});
