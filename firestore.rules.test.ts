/**
 * Dirty Dozen Security Rules Test Suite for AVO
 * Run against Firebase Firestore Emulator with @firebase/rules-unit-testing.
 */
import fs from 'node:fs';

export const DIRTY_DOZEN_CASES = [
  {
    id: 1,
    name: 'PII Cross-User Read',
    path: 'users/userA/private/account',
    operation: 'get',
    actor: 'userB',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 2,
    name: 'Identity Spoofing on Chat Create',
    path: 'users/userA/chats/chat_1',
    operation: 'create',
    actor: 'userB',
    payload: { id: 'chat_1', ownerId: 'userA', name: 'Spoof' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Profile',
    path: 'users/userA',
    operation: 'create',
    actor: 'userA',
    payload: { uid: 'userA', username: 'alice', displayName: 'Alice', about: '', avatarColor: '#2ec4a0', isAdmin: true },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 4,
    name: 'Unverified Email Mutation',
    path: 'posts/post_1',
    operation: 'create',
    actor: 'unverifiedUser',
    payload: { id: 'post_1', authorId: 'unverifiedUser', username: 'anon', emoji: '✨', themeIndex: 0, caption: 'Hi', likesCount: 0, visibility: 'public', ts: 1 },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 5,
    name: 'Orphaned Message Write',
    path: 'users/userA/chats/missing_chat/messages/msg_1',
    operation: 'create',
    actor: 'userA',
    payload: { id: 'msg_1', ownerId: 'userA', chatId: 'missing_chat', from: 'out', text: 'Orphan', status: 'sent', star: false, ts: 1 },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 6,
    name: 'ID Poisoning Attack',
    path: 'posts/invalid$id!bad',
    operation: 'create',
    actor: 'userA',
    payload: { id: 'invalid$id!bad', authorId: 'userA', username: 'alice', emoji: '✨', themeIndex: 0, caption: 'Hi', likesCount: 0, visibility: 'public', ts: 1 },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 7,
    name: 'Timestamp Spoofing',
    path: 'posts/post_2',
    operation: 'create',
    actor: 'userA',
    payload: { id: 'post_2', authorId: 'userA', username: 'alice', emoji: '✨', themeIndex: 0, caption: 'Backdated', likesCount: 0, visibility: 'public', ts: 1, createdAt: new Date(0), updatedAt: new Date(0) },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 8,
    name: 'LikesCount Inflation Without Like Doc',
    path: 'posts/post_1',
    operation: 'update',
    actor: 'userB',
    payload: { likesCount: 99999 },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 9,
    name: 'Unpaired Like Doc Creation',
    path: 'posts/post_1/likes/userB',
    operation: 'create',
    actor: 'userB',
    payload: { userId: 'userB', postId: 'post_1' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 10,
    name: 'Cross-Author Post Edit',
    path: 'posts/post_1',
    operation: 'update',
    actor: 'userB',
    payload: { caption: 'Tampered' },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 11,
    name: 'Unbounded Array Size DoS',
    path: 'users/userA/private/account',
    operation: 'update',
    actor: 'userA',
    payload: { seenStories: Array.from({ length: 25 }, (_, i) => `u${i}`) },
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 12,
    name: 'Cross-User Chat List Scraping',
    path: 'users/userA/chats',
    operation: 'list',
    actor: 'userB',
    expected: 'PERMISSION_DENIED'
  }
];

export function verifyRulesFileExists(): boolean {
  return fs.existsSync('firestore.rules');
}
