# Security Specification & Red-Team Test Matrix

## Data Invariants
1. Every complaint document in `/complaints/{complaintId}` MUST carry `ownerId == request.auth.uid`, set by a verified Google or Phone-authenticated user.
2. Regular users cannot read, list, update, or delete complaints belonging to another user (`ownerId != request.auth.uid`). Only verified admins (`isAdmin()`) can list all complaints or update `status` (`submitted` | `under_review` | `resolved`).
3. New complaints MUST start with `status == 'submitted'`, non-negative `amountLostInr`, bounded string lengths, and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
4. Owner updates to `/complaints/{complaintId}` cannot alter `ownerId`, `authMethod`, `createdAt`, or `status`, and are blocked once `status != 'submitted'`.
5. Private user profiles under `/users/{userId}/private/profile` contain PII (`email`, `phoneNumber`) and are strictly restricted to `isOwner(userId)` or `isAdmin()`.
6. Logged-in user directory records (`/userAccounts/{userId}`) and audit entries (`/loginEvents/{eventId}`) can only be created/updated by the verified user matching `uid == request.auth.uid` with server timestamps (`request.time`), and can only be listed globally by verified admins (`isAdmin()`). Login events are strictly immutable (`allow update, delete: if false`).
7. Admin allowlist entries under `/admins/{userId}` can only be listed, created, updated, or deleted by an existing verified admin (`isAdmin()`), and an admin cannot delete their own admin entry.

## Dirty Dozen Payloads (Must All Be Denied)
1. Unauthenticated `create` on `/complaints/c1`, `/userAccounts/u1`, or `/loginEvents/e1` -> DENIED (`isVerifiedUser()` fails).
2. Spoofed `ownerId` or `uid` (`uid: "victim-uid"`) by another signed-in user -> DENIED (`request.auth.uid` match fails).
3. Ghost/shadow field injection (`role: "superadmin"`) on `/complaints/c1`, `/userAccounts/u1`, or `/admins/a1` -> DENIED (`keys().hasOnly(...)` fails).
4. Client-spoofed timestamp (`createdAt` / `loggedInAt` / `lastLoginAt` != `request.time`) -> DENIED.
5. Non-admin `list` on `/userAccounts`, `/loginEvents`, `/admins`, or unfiltered `/complaints` -> DENIED (`isAdmin()` fails).
6. Non-admin `create`, `update`, or `delete` on `/admins/{userId}` -> DENIED (`isAdmin()` fails).
7. Any `update` or `delete` on `/loginEvents/{eventId}` -> DENIED (`allow update, delete: if false`).
8. Negative `amountLostInr: -500` or invalid `loginCount` (`0` on create, `+5` jump on update) -> DENIED.
9. Oversized string fields (`description > 1500`, `userAgent > 240`) or invalid doc IDs -> DENIED.
10. Owner attempting to change complaint `status` from `submitted` to `resolved` -> DENIED (`affectedKeys().hasOnly(...)` fails).
11. Owner attempting to edit a complaint after `status` moved to `under_review` or `resolved` -> DENIED (`existing().status == 'submitted'` fails).
12. Admin attempting to self-delete their own `/admins/{uid}` entry -> DENIED (`userId != request.auth.uid` fails).
