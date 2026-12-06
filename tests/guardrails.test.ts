import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

test('no public route or component imports the staff-only module', () => {
  const publicFiles = [
    ...walk(path.join(root, 'app')).filter((f) => !f.includes('/staff/') && !f.includes('/admin/') && !f.includes('/actions/')),
    ...walk(path.join(root, 'components')).filter((f) => !f.includes('staff')),
    path.join(root, 'lib/public-item.ts'),
  ];

  for (const file of publicFiles) {
    const source = readFileSync(file, 'utf8');
    assert.equal(
      /from ['"]@?\/?[^'"]*private-item['"]/.test(source),
      false,
      `${path.relative(root, file)} must not import private-item`,
    );
  }
});

test('the public DTO never exposes a private column name', () => {
  const source = readFileSync(path.join(root, 'lib/public-item.ts'), 'utf8');
  const dto = source.slice(source.indexOf('export type PublicItem'), source.indexOf('export const PUBLIC_ITEM_FIELDS'));
  for (const forbidden of ['verification_answer', 'reporter_contact', 'private_notes', 'reporter_id', 'handover_code']) {
    assert.equal(dto.includes(forbidden), false, `PublicItem exposes ${forbidden}`);
  }
  assert.equal(/\.\.\.row/.test(source), false, 'the projection must not spread the row');
});

test('the media route refuses hidden-photo items', () => {
  const source = readFileSync(path.join(root, 'app/api/media/[id]/route.ts'), 'utf8');
  assert.match(source, /sensitive_hidden_photo = false/);
});

test('admin and staff routes are guarded', () => {
  const admin = readFileSync(path.join(root, 'app/admin/page.tsx'), 'utf8');
  assert.match(admin, /requireAdmin\(/);
  const staff = readFileSync(path.join(root, 'app/staff/page.tsx'), 'utf8');
  assert.match(staff, /requireStaff\(/);
  const adminActions = readFileSync(path.join(root, 'app/actions/admin.ts'), 'utf8');
  assert.ok((adminActions.match(/requireAdmin\(/g) ?? []).length >= 6, 'every admin action must call requireAdmin');
});

test('the retention cron requires a secret', () => {
  const source = readFileSync(path.join(root, 'app/api/cron/retention/route.ts'), 'utf8');
  assert.match(source, /CRON_SECRET/);
  assert.match(source, /401/);
});
