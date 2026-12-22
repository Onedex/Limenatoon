import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_CODE_ERROR_MESSAGE,
  normalizeUsername,
  validateLoginForm,
  validateRegistration,
  mapProfileToSafeUser,
  normalizeSaweriaUrl,
  validateSaweriaUrl,
  getSafeSaweriaHref,
  LIMENATOON_DEFAULT_SAWERIA_URL,
  resolveSaweriaSupportTarget,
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

test('validateSaweriaUrl and getSafeSaweriaHref enforce saweria.co domain while allowing empty', () => {
  assert.equal(validateSaweriaUrl(''), undefined);
  assert.equal(validateSaweriaUrl('   '), undefined);
  assert.equal(normalizeSaweriaUrl('   '), null);
  assert.equal(getSafeSaweriaHref(null), null);
  assert.equal(getSafeSaweriaHref(''), null);

  assert.equal(validateSaweriaUrl('https://saweria.co/penulislimena'), undefined);
  assert.equal(validateSaweriaUrl('http://saweria.co/penulislimena'), undefined);
  assert.equal(
    getSafeSaweriaHref('  HTTPS://Saweria.co/PenulisLimena  '),
    'https://saweria.co/PenulisLimena'
  );

  assert.ok(validateSaweriaUrl('https://saweria.co/'));
  assert.ok(validateSaweriaUrl('https://trakteer.id/penulis'));
  assert.ok(validateSaweriaUrl('https://saweria.co.evil.com/penulis'));
  assert.ok(validateSaweriaUrl('javascript:alert(1)'));
  assert.equal(getSafeSaweriaHref('https://evil.example/hack'), null);
});

test('mapProfileToSafeUser carries trimmed saweriaUrl or null cleanly', () => {
  const withSaweria = mapProfileToSafeUser({
    id: 'u-3',
    email: 'penulis@limena.id',
    fullName: 'Raka',
    username: 'raka',
    role: 'member',
    saweriaUrl: ' https://saweria.co/raka ',
  });
  assert.equal(withSaweria.saweriaUrl, 'https://saweria.co/raka');

  const withoutSaweria = mapProfileToSafeUser({
    id: 'u-4',
    email: 'kosong@limena.id',
    fullName: 'Sari',
    username: 'sari',
    role: 'member',
    saweriaUrl: null,
  });
  assert.equal(withoutSaweria.saweriaUrl, null);
});

test('resolveSaweriaSupportTarget uses personal link when valid and falls back to official Limenatoon link', () => {
  const personal = resolveSaweriaSupportTarget('https://saweria.co/penulis_hebat');
  assert.deepEqual(personal, {
    href: 'https://saweria.co/penulis_hebat',
    label: 'Suka cerita ini? Dukung penulis via Saweria',
    isAuthorPersonal: true,
  });

  const expectedFallback = {
    href: LIMENATOON_DEFAULT_SAWERIA_URL,
    label: 'Suka cerita ini? Dukung tim Limenatoon via Saweria',
    isAuthorPersonal: false,
  };
  assert.equal(LIMENATOON_DEFAULT_SAWERIA_URL, 'https://saweria.co/limenatoon');
  assert.deepEqual(resolveSaweriaSupportTarget(null), expectedFallback);
  assert.deepEqual(resolveSaweriaSupportTarget(undefined), expectedFallback);
  assert.deepEqual(resolveSaweriaSupportTarget(''), expectedFallback);
  assert.deepEqual(resolveSaweriaSupportTarget('   '), expectedFallback);
  assert.deepEqual(resolveSaweriaSupportTarget('https://invalid.example/x'), expectedFallback);
});
