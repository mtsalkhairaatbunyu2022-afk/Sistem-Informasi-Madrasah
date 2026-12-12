# Security Specification — Sistem Informasi Madrasah

## 1. Data Invariants
1. All application data (`assets`, `students`, `attendance`, `assessments`, and `UserProfile`) is strictly scoped under `/users/{userId}/...` where `userId == request.auth.uid`.
2. Users must have a verified Google email (`request.auth.token.email_verified == true`) for all reads and writes.
3. Document IDs (`userId`, `assetId`, `studentId`, `subjectId`) must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and `dateId` must match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`.
4. All strings enforce explicit `.size()` bounds; `gambar` is bounded to `<= 250000` chars to prevent 1 MB Firestore document exhaustion, and `namaMapel` is bounded to `1..120` chars.
5. `ownerId`, `id`/`uid`/`date`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` are strictly validated against `request.time`.
6. Every `list` query evaluates `existing().ownerId == request.auth.uid` on `resource.data`.

## 2. "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/u1/assets/a1`.
2. Unverified email (`email_verified: false`) writing to `/users/u1/students/s1`.
3. Cross-tenant read (`u2` reading `/users/u1/assets/a1` or listing `/users/u1/students`).
4. Identity spoofing (`u1` creating `/users/u1/assets/a1` with `ownerId: "u2"`).
5. Shadow/ghost field injection (`u1` creating asset or assessment with extra `isAdmin: true` field).
6. Oversized ID (`assetId` / `subjectId` > 128 chars or invalid characters like `../evil`).
7. Oversized `gambar` (> 250,000 chars) or oversized `namaMapel` (> 120 chars) attempting Denial-of-Wallet storage abuse.
8. Client-spoofed `createdAt` or `updatedAt` timestamp not equal to `request.time`.
9. Mutating immutable `ownerId` or `createdAt` during `update`.
10. Invalid `jumlahBarang` negative or mismatched condition counts (`kondisiBaik < 0`).
11. Invalid `dateId` format (e.g. `2026-13-99` / `not-a-date`) on `/users/u1/attendance/{dateId}`.
12. Unbounded `records` or `scores` map (`size() > 1000`) on `/users/u1/attendance/{dateId}` or `/users/u1/assessments/{subjectId}`.
