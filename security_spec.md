# BHARTEA Firestore Security Specification

## 1. Data Invariants
1. All public catalog collections (`/contentItems`, `/popups`, `/config/*`) contain zero PII (no emails, phone numbers, or addresses). Writers are recorded by opaque `request.auth.uid` only.
2. Public visitors (authenticated or not) may read `/contentItems`, `/popups`, and `/config/{configId}` so every user receives live content updates immediately.
3. Only verified admins (`request.auth.token.email_verified == true` and either matching the bootstrapped owner email or having an active document in `/admins/{uid}`) may create, update, or delete content, popups, or global config.
4. Every document ID path variable must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on single-document operations (`get`, `create`, `update`, `delete`).
5. Every `create` and `update` must satisfy its dedicated `isValid*` helper enforcing strict keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), type safety, string `.size()` bounds, bounded list sizes, and server timestamp integrity (`updatedAt == request.time`).
6. `createdAt` and `id` on `contentItems` and `id` on `popups` are immutable after creation.
7. `admins/{uid}` documents can only be read by that UID or an admin, and only modified by an existing verified admin.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Create**: Anonymous caller attempts `setDoc('/contentItems/hack1', {...})`.
2. **Non-Admin Verified User Write**: Signed-in non-admin user attempts `updateDoc('/config/appearance', { topBarIntensity: 99 })`.
3. **Spoofed Unverified Admin Email**: Caller claims owner email with `email_verified: false` and writes `/contentItems/spoof`.
4. **Shadow Field Injection**: Admin creates `/contentItems/shadow1` including ghost field `isVerified: true`.
5. **Identity Spoofing (`updatedBy`)**: Admin writes `/contentItems/idspoof` with `updatedBy: "other-uid"`.
6. **Client Timestamp Forgery**: Admin writes `/config/appearance` with `updatedAt: Timestamp.fromMillis(0)` instead of `request.time`.
7. **ID Poisoning**: Admin creates `/contentItems/<150-char invalid id with spaces>`.
8. **Value Poisoning (String Exhaustion)**: Admin updates `/contentItems/valid1` with `title` of length 5000.
9. **Unbounded Array Attack**: Admin writes `/config/subCategories` with 100 items in `post`.
10. **Immutable Field Mutation**: Admin updates `/contentItems/valid1` changing `createdAt` or `id`.
11. **Self-Privilege Escalation**: Regular verified user writes `/admins/<ownUid>` with `{ uid: ownUid, active: true }`.
12. **Unknown Collection Write**: Any user (even admin) writes to `/users/leak1` or `/random/x` (blocked by default-deny catch-all).
