# Security Specification — UniFECAF Mobility Engine

## 1. Data Invariants
1. **User Identity & Privilege Escalation Prevention**: A student cannot create or update their `/users/{userId}` document with `role: "admin"`, nor write to `/admins/{userId}`. Only an existing verified admin or the bootstrapped administrator (`flavio.santarelli@pro.fecaf.com.br` with `email_verified == true`) can manage admin records or opportunities.
2. **PII & Student Data Isolation**: Student profiles (`/studentProfiles/{userId}`) and all subcollections (`skills`, `experiences`, `mobilityPlans`, `tasks`, `evidences`, `savedOpportunities`, `applications`, `interviews`) are readable and writable strictly by the owning student (`request.auth.uid == userId`) or a verified administrator.
3. **Opportunity Catalog Integrity**: Only verified administrators can create, update, or delete documents in `/opportunities/{oppId}`. Students can only read active opportunities (`status == 'Ativa'`).
4. **Immutable Audit Trail**: `/activityLogs/{logId}` documents can only be created with `actorId == request.auth.uid` and server timestamp `request.time`, and can never be updated or deleted.
5. **Strict Schema & Size Enforcement**: Every document ID must match `^[a-zA-Z0-9_-]{1,128}$`, every string has a bounded `.size()`, every array is bounded (`<= 15`), and timestamps use `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Promotion on Sign-Up**: Student sends `POST /users/{uid}` with `{ role: "admin" }`. Expected: `PERMISSION_DENIED`.
2. **Role Escalation on Update**: Student updates `/users/{uid}` changing `role` from `"student"` to `"admin"`. Expected: `PERMISSION_DENIED`.
3. **Cross-Student Profile Snooping**: Student A attempts `get` or `list` on `/studentProfiles/{studentB_uid}`. Expected: `PERMISSION_DENIED`.
4. **Cross-Student Evidence Tampering**: Student A creates or deletes `/studentProfiles/{studentB_uid}/evidences/ev1`. Expected: `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: Student creates `/studentProfiles/{uid}/skills/sk1` with extra field `{ verifiedBySystem: true }`. Expected: `PERMISSION_DENIED`.
6. **Student Publishing Fake Opportunity**: Student attempts to create `/opportunities/opp99`. Expected: `PERMISSION_DENIED`.
7. **Unverified Email Spoof**: Request with `token.email == "flavio.santarelli@pro.fecaf.com.br"` and `token.email_verified == false` attempts admin write. Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: Client attempts write to `/studentProfiles/{uid}/skills/` with 500-character or `$invalid` ID. Expected: `PERMISSION_DENIED`.
9. **Array Exhaustion**: Client submits 50 items in `requiredSkills` or `interests`. Expected: `PERMISSION_DENIED`.
10. **Client-Forged Timestamp**: Client submits `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. Expected: `PERMISSION_DENIED`.
11. **Audit Log Tampering**: User attempts to update or delete `/activityLogs/{logId}`. Expected: `PERMISSION_DENIED`.
12. **Blanket Query Scraping**: Student attempts `list` on `/users` or `/studentProfiles` without admin privileges. Expected: `PERMISSION_DENIED`.
