import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

function readRules(): string {
  if (fs.existsSync(rulesPath)) return fs.readFileSync(rulesPath, 'utf8');
  return fs.readFileSync(draftPath, 'utf8');
}

test('Firestore rules enforce default-deny global safety net and rules_version 2', () => {
  const rules = readRules();
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('Firestore rules cover every collection in firebase-blueprint.json', () => {
  const rules = readRules();
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));
  const collectionPaths = Object.keys(blueprint.firestore || {});
  assert.ok(collectionPaths.length >= 5, 'Expected at least 5 Firestore paths in blueprint');
  for (const colPath of collectionPaths) {
    const segments = colPath.split('/').filter(Boolean);
    const leafCollection = segments[segments.length - 2];
    assert.ok(
      rules.includes(`match /${leafCollection}/`),
      `Missing match block for collection: ${leafCollection}`
    );
  }
});

test('Firestore rules enforce Eight Pillars (email_verified, isValidId, hasOnly, request.time, owner list guard)', () => {
  const rules = readRules();
  // Dirty Dozen #2: email_verified required
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  // Dirty Dozen #3: PII isolation (no users list)
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow list:\s*if false;/);
  // Dirty Dozen #5: Strict hasAll + hasOnly checks
  assert.ok(rules.includes('data.keys().hasAll('));
  assert.ok(rules.includes('data.keys().hasOnly('));
  assert.ok(rules.includes('affectedKeys().hasOnly('));
  // Dirty Dozen #6: ID poisoning guard
  assert.ok(rules.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  // Dirty Dozen #7 & #8: Array and string size limits matching blueprint
  assert.ok(rules.includes('data.items.size() <= 25'));
  assert.ok(rules.includes('data.notes.size() <= 2000'));
  // Dirty Dozen #9: Temporal integrity
  assert.ok(rules.includes('incoming().createdAt == request.time'));
  assert.ok(rules.includes('incoming().updatedAt == request.time'));
  // Dirty Dozen #12: Parent Master Gate
  assert.ok(rules.includes('parentUserExists(userId)'));
  // Pillar 8: Secure list queries checking resource.data without get()
  assert.ok(rules.includes('allow list: if isOwner(userId) && resource.data.ownerId == request.auth.uid;'));
});
