# TRUSTMETER AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **PII Isolation**: `/users/{userId}` contains `email` and `displayName`. Only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may `get`, `create`, `update`, or `delete` their profile. Blanket reads and `list` are denied.
2. **Parent Master Gate**: Every subcollection document (`shortlists`, `followedEntities`, `alerts`, `analyses`) under `/users/{userId}` requires that the parent `/users/{userId}` document exists and that `request.auth.uid == userId` and `incoming().ownerId == request.auth.uid`.
3. **Strict Schema & No Shadow Fields**: Every `create` checks `keys().hasAll(...)` and `keys().hasOnly(...)`; every `update` begins with `isValid[Entity](incoming())` and enforces explicit action-based `affectedKeys().hasOnly(...)`.
4. **Immutable Ownership & Temporal Integrity**: `ownerId` (or `uid`) and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Path Variable Hardening & Resource Bounds**: Document IDs must satisfy `^[a-zA-Z0-9_\-]+$` (<= 128 chars) on single-document operations (`get`, `create`, `update`, `delete`). Every string enforces `.size()` limits, and `items` array on `Shortlist` is strictly bounded to `<= 25` elements with first-element type verification.
6. **Secure List Queries**: `allow list` never invokes `get()`/`exists()` and explicitly evaluates `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Condition | Expected Result |
|---|--------------|-------------|-------------------------------|-----------------|
| 1 | Unauthenticated Read | `/users/u1/shortlists/s1` | `auth = null` | `PERMISSION_DENIED` |
| 2 | Unverified Email Write | `/users/u1/shortlists/s1` | `auth.token.email_verified = false` | `PERMISSION_DENIED` |
| 3 | Cross-User PII Read | `/users/u2` | `auth.uid = 'u1'` reading `u2` | `PERMISSION_DENIED` |
| 4 | Identity Spoofing | `/users/u1/shortlists/s1` | `ownerId: 'u2'` while `auth.uid = 'u1'` | `PERMISSION_DENIED` |
| 5 | Shadow / Ghost Field | `/users/u1/shortlists/s1` | Extra field `isAdmin: true` on create | `PERMISSION_DENIED` |
| 6 | ID Poisoning | `/users/u1/shortlists/invalid..id!` | Document ID with illegal chars / >128 chars | `PERMISSION_DENIED` |
| 7 | Array Overflow (DoW) | `/users/u1/shortlists/s1` | `items` array with 26 elements | `PERMISSION_DENIED` |
| 8 | String Resource Poisoning | `/users/u1/shortlists/s1` | `notes` string length 2001+ chars | `PERMISSION_DENIED` |
| 9 | Client Timestamp Forgery | `/users/u1/analyses/a1` | `createdAt` != `request.time` | `PERMISSION_DENIED` |
| 10 | Immutable Owner Mutation | `/users/u1/shortlists/s1` | Update changing `ownerId` or `createdAt` | `PERMISSION_DENIED` |
| 11 | Value Poisoning on Update | `/users/u1/alerts/al1` | Update setting `read: "yes"` (wrong type) | `PERMISSION_DENIED` |
| 12 | Orphaned Subcollection Write | `/users/u1/shortlists/s1` | Parent `/users/u1` does not exist | `PERMISSION_DENIED` |
