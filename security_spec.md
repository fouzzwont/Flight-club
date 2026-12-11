# Flight Club Firestore Security Specification

## 1. Data Invariants
1. Every document lives under `/users/{userId}` where `userId == request.auth.uid`.
2. Unauthenticated requests (`request.auth == null`) are denied for all reads and writes.
3. No user may read, list, create, update, or delete any document under another user's `{userId}` path.
4. Listing the top-level `/users` collection is denied (`allow list: if false`) to prevent user enumeration.
5. Every subcollection document (`trips`, `claims`, `expenses`, `messages`) must carry `ownerId == request.auth.uid`, which is immutable after creation.
6. Every document ID path parameter (`userId`, `tripId`, `claimId`, `expenseId`, `messageId`) must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters.
7. All string fields enforce bounded `.size()` limits and enum allowlists; arrays (`notifications`, `history`) are strictly bounded (`<= 40`, `<= 100`).
8. Server timestamps (`request.time`) are enforced on `createdAt` (create, immutable thereafter) and `updatedAt` (create and update).
9. No passwords, payment card details, or government ID numbers are stored in Firestore documents.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Trip Read**: `get(/users/alice/trips/trip-1)` with `auth == null`.
2. **Cross-User Trip Read**: `get(/users/alice/trips/trip-1)` signed in as `bob`.
3. **User Enumeration**: `list(/users)` signed in as `bob`.
4. **Cross-User Owner Spoofing**: `create(/users/bob/trips/trip-1, { ownerId: "alice", ... })` signed in as `bob`.
5. **Ghost Field Injection (Shadow Update)**: `create(/users/bob/trips/trip-1, { ..., isAdmin: true })` signed in as `bob`.
6. **Immutable Owner Mutation**: `update(/users/bob/trips/trip-1, { ownerId: "alice" })` signed in as `bob`.
7. **Timestamp Forgery**: `create(/users/bob/trips/trip-1, { createdAt: "2020-01-01T00:00:00Z", ... })` (non-`request.time`).
8. **ID Poisoning**: `create(/users/bob/trips/../../other, { ... })` or 200-char ID.
9. **Resource Exhaustion (1MB String)**: `create(/users/bob/expenses/exp-1, { description: "<1MB string>", ... })`.
10. **Invalid Enum Injection**: `update(/users/bob/claims/trip-1, { status: "GuaranteedPaid" })`.
11. **Array Overflow**: `update(/users/bob, { notifications: [/* 41 items */] })`.
12. **Unbounded Type Poisoning**: `create(/users/bob/expenses/exp-1, { amount: -500 })` or `amount: "free"`.
