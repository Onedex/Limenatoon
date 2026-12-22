import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const schemaPath = path.resolve(process.cwd(), 'supabase/schema.sql');
const dbServicePath = path.resolve(process.cwd(), 'src/services/supabaseDb.ts');
const supabaseClientPath = path.resolve(process.cwd(), 'src/lib/supabase.ts');

const schemaSql = fs.readFileSync(schemaPath, 'utf8');
const dbServiceTs = fs.readFileSync(dbServicePath, 'utf8');
const supabaseClientTs = fs.readFileSync(supabaseClientPath, 'utf8');

test('supabase/schema.sql is idempotent, safe for existing data, and reloads PostgREST schema', () => {
  assert.equal(/drop\s+table/i.test(schemaSql), false, 'Must never DROP TABLE');
  assert.match(schemaSql, /grant\s+usage\s+on\s+schema\s+public\s+to\s+anon,\s*authenticated;/i);
  assert.match(schemaSql, /notify\s+pgrst,\s*'reload schema';/i);

  const createPolicies = schemaSql.match(/create\s+policy\s+"([^"]+)"/gi) ?? [];
  assert.ok(createPolicies.length >= 20, 'Expected full RLS policies for all tables');
  for (const stmt of createPolicies) {
    const nameMatch = stmt.match(/"([^"]+)"/);
    assert.ok(nameMatch);
    assert.ok(
      schemaSql.includes(`drop policy if exists "${nameMatch[1]}"`),
      `Missing DROP POLICY IF EXISTS for "${nameMatch[1]}"`
    );
  }
});

test('all tables and columns queried in supabaseDb.ts exist in schema.sql with ALTER TABLE ADD COLUMN IF NOT EXISTS', () => {
  const requiredTableColumns: Record<string, string[]> = {
    profiles: ['id', 'full_name', 'username', 'role', 'saweria_url', 'created_at'],
    novels: [
      'id',
      'title',
      'author',
      'author_id',
      'author_username',
      'synopsis',
      'cover_image',
      'genre',
      'genres',
      'label',
      'release_day',
      'status',
      'likes_count',
      'views_count',
      'rating',
      'featured_in_hero',
      'editor_pick',
      'created_at',
    ],
    chapters: [
      'id',
      'novel_id',
      'chapter_number',
      'title',
      'content',
      'status',
      'release_date',
      'likes_count',
      'author_id',
      'created_at',
    ],
    reading_history: [
      'user_id',
      'novel_id',
      'chapter_id',
      'chapter_number',
      'chapter_title',
      'updated_at',
    ],
    likes: ['id', 'user_id', 'target_type', 'target_id', 'created_at'],
    follows: ['id', 'follower_id', 'author_key', 'created_at'],
    comments: [
      'id',
      'novel_id',
      'chapter_id',
      'user_id',
      'author_name',
      'author_username',
      'author_role',
      'content',
      'created_at',
    ],
    submissions: [
      'id',
      'user_id',
      'author_name',
      'title',
      'genre',
      'purpose',
      'synopsis',
      'contact',
      'created_at',
    ],
  };

  for (const [table, cols] of Object.entries(requiredTableColumns)) {
    assert.ok(
      schemaSql.includes(`create table if not exists public.${table}`),
      `Missing CREATE TABLE IF NOT EXISTS public.${table}`
    );
    assert.ok(
      dbServiceTs.includes(`.from('${table}')`),
      `Expected ${table} to be queried in supabaseDb.ts`
    );
    for (const col of cols) {
      if (col !== 'id' && table !== 'profiles') {
        assert.ok(
          schemaSql.includes(`alter table public.${table} add column if not exists ${col} `),
          `Missing ALTER TABLE public.${table} ADD COLUMN IF NOT EXISTS ${col}`
        );
      } else {
        assert.ok(schemaSql.includes(col), `Missing column ${col} in ${table}`);
      }
    }
  }
});

test('supabase client supports sb_publishable_ keys, surfaces Postgres error codes, and handles 23514 release_day check', () => {
  assert.ok(supabaseClientTs.includes('sb_publishable_'));
  assert.ok(dbServiceTs.includes('error.code'));
  assert.ok(dbServiceTs.includes('error.message'));
  assert.ok(dbServiceTs.includes('console.error'));
  assert.ok(dbServiceTs.includes('23514'));
  assert.ok(schemaSql.includes('drop constraint if exists novels_release_day_check'));
  assert.ok(schemaSql.includes('add constraint novels_release_day_check'));
});
