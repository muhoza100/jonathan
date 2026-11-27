# Security Specification — AVO Firestore Architecture

## 1. Data Invariants
1. **Identity Isolation (PII Boundary)**: Personally identifiable information (`email`, `dob`, `termsAccepted`) and private preferences (`settings`, `seenStories`, `likedTrackIds`, `currentTrackId`, `volume`) reside strictly in `/users/{userId}/private/account`, readable and writable only when `request.auth.uid == userId`. Public user profiles in `/users/{userId}` contain zero PII.
2. **Master Gate & Relational Ownership**: Every chat in `/users/{userId}/chats/{chatId}` belongs to an existing `/users/{userId}` document (`ownerId == request.auth.uid == userId`), and every message in `/users/{userId}/chats/{chatId}/messages/{messageId}` requires the parent chat document to exist (`exists(...)` or `existsAfter(...)` on batch create).
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `authorId`, `postId`, `chatId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must match `request.time`.
4. **Atomic Like Synchronization**: Creating or deleting `/posts/{postId}/likes/{likeUserId}` is strictly coupled via `getAfter()` and `existsAfter()` to an atomic `+1` / `-1` update of `likesCount` on `/posts/{postId}`.
5. **Strict Schema & Path Hardening**: Every single-document operation validates `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars), exact key sets (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), bounded strings, bounded arrays (`seenStories <= 20`, `likedTrackIds <= 50`), and `request.auth.token.email_verified == true` for all mutations.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **PII Cross-User Read**: User B attempts `get('/users/userA/private/account')`. Expected: `PERMISSION_DENIED`.
2. **Identity Spoofing on Chat Create**: User B attempts `create('/users/userA/chats/c1', { ownerId: 'userA', ... })`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection on Profile**: User A attempts `create('/users/userA', { ...valid, isAdmin: true })`. Expected: `PERMISSION_DENIED`.
4. **Unverified Email Mutation**: User with `email_verified: false` attempts `create('/posts/p1', validPost)`. Expected: `PERMISSION_DENIED`.
5. **Orphaned Message Write**: User A attempts `create('/users/userA/chats/nonexistent/messages/m1', validMsg)`. Expected: `PERMISSION_DENIED`.
6. **ID Poisoning Attack**: User A attempts `create('/posts/bad$id..with/spaces', validPost)`. Expected: `PERMISSION_DENIED`.
7. **Timestamp Spoofing**: User A attempts `create('/posts/p1', { ...validPost, createdAt: Timestamp(2020-01-01) })`. Expected: `PERMISSION_DENIED`.
8. **LikesCount Inflation**: User A attempts standalone `update('/posts/p1', { likesCount: 99999, updatedAt: serverTimestamp() })` without atomic like doc. Expected: `PERMISSION_DENIED`.
9. **Duplicate Like / Unpaired Like**: User A attempts `create('/posts/p1/likes/userA', validLike)` without incrementing `posts/p1.likesCount` atomically. Expected: `PERMISSION_DENIED`.
10. **Cross-Author Post Edit/Delete**: User B attempts `update('/posts/p1', { caption: 'hacked', updatedAt: serverTimestamp() })` on User A's post. Expected: `PERMISSION_DENIED`.
11. **Unbounded Array / String DoS**: User A attempts `update('/users/userA/private/account', { seenStories: [25 items], updatedAt: serverTimestamp() })` or a 50KB caption on a post. Expected: `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: User B attempts `list('/users/userA/chats')` without owning `userA`. Expected: `PERMISSION_DENIED`.
