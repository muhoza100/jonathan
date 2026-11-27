import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  COL,
  DEFAULT_SETTINGS,
  DEFAULT_TRACKS,
  FEED_THEMES,
  STARTER_CHATS,
  STARTER_POSTS,
} from '../constants';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AiMessage,
  AiSource,
  Chat,
  ChatMessage,
  DisappearOption,
  FeedPost,
  FocusStats,
  FocusTask,
  FocusTaskTag,
  GameScore,
  MusicTrack,
  PostComment,
  UserPrivateAccount,
  UserProfile,
  UserSettings,
} from '../types';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'x1';
  return `${prefix}_${Date.now()}_${rand}`.slice(0, 120);
}

function clampStr(val: string, max: number, fallback = ''): string {
  const trimmed = (val || '').trim();
  if (!trimmed && fallback) return fallback.slice(0, max);
  return trimmed.slice(0, max);
}

function sanitizeUsername(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 30);
  if (cleaned.length >= 3) return cleaned;
  return `avo_${cleaned || 'user'}`.slice(0, 30);
}

export function sanitizeHttpUrl(raw: string): string {
  try {
    const parsed = new URL((raw || '').trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1000);
    }
    return '';
  } catch {
    return '';
  }
}

export async function ensureUserProvisioned(
  firebaseUser: User,
  signupInfo?: { username?: string; dob?: string }
): Promise<void> {
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'account');
  const scoreRef = doc(db, 'gameScores', uid);

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(privateRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/account`);
  }

  const email = clampStr(firebaseUser.email || `${uid}@avo.local`, 254, `${uid}@avo.local`);
  const chosenName = signupInfo?.username?.trim();
  const displayName = clampStr(
    chosenName || firebaseUser.displayName || email.split('@')[0] || 'You',
    40,
    'You'
  );
  const username = sanitizeUsername(chosenName || email.split('@')[0] || displayName);
  const dob = clampStr(signupInfo?.dob || '', 20);

  if (!userSnap.exists() || !privateSnap.exists()) {
    const batch = writeBatch(db);
    if (!userSnap.exists()) {
      batch.set(userRef, {
        uid,
        username,
        displayName,
        about: DEFAULT_SETTINGS.about,
        avatarColor: COL[uid.charCodeAt(0) % COL.length],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (!privateSnap.exists()) {
      batch.set(privateRef, {
        uid,
        email,
        dob,
        termsAccepted: true,
        settings: {
          ...DEFAULT_SETTINGS,
          name: displayName,
        },
        seenStories: [],
        likedTrackIds: ['track_3', 'track_6'],
        currentTrackId: '',
        volume: 80,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }

  // Ensure game score doc exists
  try {
    const scoreSnap = await getDoc(scoreRef);
    if (!scoreSnap.exists()) {
      await setDoc(scoreRef, {
        uid,
        username: displayName,
        bestWave: 1,
        bestSlain: 0,
        totalSlain: 0,
        gamesPlayed: 0,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gameScores/${uid}`);
  }

  // Seed starter chats if user has zero chats and hasn't had chats before
  if (!userSnap.exists()) {
    await seedStarterChats(uid);
  }

  // Seed starter focus tasks if user has zero tasks
  await seedStarterFocusIfEmpty(uid);

  // Seed shared tracks if /tracks is empty
  await seedTracksIfEmpty();

  // Seed starter feed posts if /posts is empty
  await seedStarterPostsIfEmpty(uid);
}

export async function seedStarterChats(uid: string): Promise<void> {
  const now = Date.now();
  const batch = writeBatch(db);
  for (const sc of STARTER_CHATS) {
    const chatRef = doc(db, 'users', uid, 'chats', sc.id);
    const lastMsg = sc.msgs[sc.msgs.length - 1];
    batch.set(chatRef, {
      id: sc.id,
      ownerId: uid,
      name: sc.name,
      about: sc.about,
      muted: false,
      archived: false,
      blocked: false,
      unread: sc.unread,
      disappear: 'Off',
      lastMessageText: lastMsg ? lastMsg.text : '',
      lastMessageTs: lastMsg ? now + lastMsg.offset : now,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const m of sc.msgs) {
      const msgRef = doc(db, 'users', uid, 'chats', sc.id, 'messages', m.id);
      batch.set(msgRef, {
        id: m.id,
        ownerId: uid,
        chatId: sc.id,
        from: m.from,
        text: m.text,
        status: 'read',
        star: false,
        reactions: [],
        ts: now + m.offset,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/chats`);
  }
}

async function seedTracksIfEmpty(): Promise<void> {
  const tracksRef = collection(db, 'tracks');
  try {
    const q = query(tracksRef, where('visibility', '==', 'public'));
    const snap = await getDocs(q);
    if (!snap.empty) return;
    const batch = writeBatch(db);
    for (const t of DEFAULT_TRACKS) {
      batch.set(doc(db, 'tracks', t.id), t);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'tracks');
  }
}

async function seedStarterPostsIfEmpty(uid: string): Promise<void> {
  const postsRef = collection(db, 'posts');
  try {
    const q = query(postsRef, where('visibility', '==', 'public'));
    const snap = await getDocs(q);
    if (!snap.empty) return;
    const now = Date.now();
    const batch = writeBatch(db);
    for (const sp of STARTER_POSTS) {
      batch.set(doc(db, 'posts', sp.id), {
        id: sp.id,
        authorId: uid,
        username: sp.username,
        emoji: sp.emoji,
        themeIndex: sp.themeIndex,
        caption: sp.caption,
        likesCount: 0,
        visibility: 'public',
        ts: now + sp.offset,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'posts');
  }
}

// ---- Real-time Subscriptions ----

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribePrivateAccount(
  uid: string,
  onData: (account: UserPrivateAccount | null) => void
): Unsubscribe {
  const path = `users/${uid}/private/account`;
  return onSnapshot(
    doc(db, 'users', uid, 'private', 'account'),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserPrivateAccount) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribeChats(
  uid: string,
  onData: (chats: Chat[]) => void
): Unsubscribe {
  const path = `users/${uid}/chats`;
  const q = query(collection(db, 'users', uid, 'chats'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Chat));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeChatMessages(
  uid: string,
  chatId: string,
  onData: (msgs: ChatMessage[]) => void
): Unsubscribe {
  const path = `users/${uid}/chats/${chatId}/messages`;
  const q = query(
    collection(db, 'users', uid, 'chats', chatId, 'messages'),
    where('ownerId', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as ChatMessage)
        .sort((a, b) => a.ts - b.ts);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeTracks(onData: (tracks: MusicTrack[]) => void): Unsubscribe {
  const q = query(collection(db, 'tracks'), where('visibility', '==', 'public'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as MusicTrack)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'tracks')
  );
}

export function subscribePosts(onData: (posts: FeedPost[]) => void): Unsubscribe {
  const q = query(collection(db, 'posts'), where('visibility', '==', 'public'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as FeedPost)
        .sort((a, b) => b.ts - a.ts);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'posts')
  );
}

export function subscribePostComments(
  postId: string,
  onData: (comments: PostComment[]) => void
): Unsubscribe {
  const path = `posts/${postId}/comments`;
  const q = query(
    collection(db, 'posts', postId, 'comments'),
    where('visibility', '==', 'public')
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as PostComment)
        .sort((a, b) => a.ts - b.ts);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribePostLike(
  postId: string,
  uid: string,
  onData: (liked: boolean) => void
): Unsubscribe {
  const path = `posts/${postId}/likes/${uid}`;
  return onSnapshot(
    doc(db, 'posts', postId, 'likes', uid),
    (snap) => {
      onData(snap.exists());
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribeGameScores(
  onData: (scores: GameScore[]) => void
): Unsubscribe {
  const q = query(collection(db, 'gameScores'), where('visibility', '==', 'public'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as GameScore)
        .sort((a, b) => b.bestSlain - a.bestSlain || b.bestWave - a.bestWave);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'gameScores')
  );
}

export function subscribeAiMessages(
  uid: string,
  onData: (messages: AiMessage[]) => void
): Unsubscribe {
  const path = `users/${uid}/aiMessages`;
  const q = query(collection(db, 'users', uid, 'aiMessages'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as AiMessage)
        .sort((a, b) => a.ts - b.ts);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeFocusTasks(
  uid: string,
  onData: (tasks: FocusTask[]) => void
): Unsubscribe {
  const path = `users/${uid}/focusTasks`;
  const q = query(collection(db, 'users', uid, 'focusTasks'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as FocusTask)
        .sort((a, b) => a.ts - b.ts);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeFocusStats(
  uid: string,
  onData: (stats: FocusStats | null) => void
): Unsubscribe {
  const path = `users/${uid}/focusStats/summary`;
  return onSnapshot(
    doc(db, 'users', uid, 'focusStats', 'summary'),
    (snap) => {
      onData(snap.exists() ? (snap.data() as FocusStats) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

// ---- Mutations ----

export async function updateSettings(
  uid: string,
  settings: UserSettings,
  syncProfile = false
): Promise<void> {
  const sanitized: UserSettings = {
    ...settings,
    name: clampStr(settings.name, 40, DEFAULT_SETTINGS.name),
    about: clampStr(settings.about, 160),
  };
  const privPath = `users/${uid}/private/account`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'account'), {
      settings: sanitized,
      updatedAt: serverTimestamp(),
    });
    if (syncProfile) {
      await updateDoc(doc(db, 'users', uid), {
        displayName: sanitized.name,
        about: sanitized.about,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, privPath);
  }
}

export async function updateSeenStories(
  uid: string,
  seenStories: string[]
): Promise<void> {
  const bounded = seenStories.slice(0, 20).map((s) => clampStr(s, 40)).filter(Boolean);
  const path = `users/${uid}/private/account`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'account'), {
      seenStories: bounded,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMusicPrefs(
  uid: string,
  prefs: { likedTrackIds: string[]; currentTrackId: string; volume: number }
): Promise<void> {
  const path = `users/${uid}/private/account`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'account'), {
      likedTrackIds: prefs.likedTrackIds.slice(0, 50).map((id) => clampStr(id, 128)).filter(Boolean),
      currentTrackId: clampStr(prefs.currentTrackId, 64),
      volume: Math.max(0, Math.min(100, Math.round(prefs.volume))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createChat(
  uid: string,
  rawName: string,
  disappear: DisappearOption
): Promise<string> {
  const chatId = makeId('chat');
  const name = clampStr(rawName, 60, 'New Chat');
  const path = `users/${uid}/chats/${chatId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'chats', chatId), {
      id: chatId,
      ownerId: uid,
      name,
      about: '',
      muted: false,
      archived: false,
      blocked: false,
      unread: 0,
      disappear,
      lastMessageText: '',
      lastMessageTs: Date.now(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateChatField(
  uid: string,
  chatId: string,
  patch:
    | { muted: boolean }
    | { archived: boolean }
    | { blocked: boolean }
    | { disappear: DisappearOption }
    | { unread: number }
): Promise<void> {
  const path = `users/${uid}/chats/${chatId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'chats', chatId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function unblockAllChats(uid: string, chatIds: string[]): Promise<void> {
  if (!chatIds.length) return;
  const batch = writeBatch(db);
  for (const chatId of chatIds) {
    batch.update(doc(db, 'users', uid, 'chats', chatId), {
      blocked: false,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/chats`);
  }
}

export async function sendChatMessage(
  uid: string,
  chatId: string,
  rawText: string,
  from: 'in' | 'out',
  status: 'sent' | 'delivered' | 'read',
  unreadIncrement: number
): Promise<string> {
  const msgId = makeId('msg');
  const text = clampStr(rawText, 2000);
  if (!text) return '';
  const ts = Date.now();
  const chatRef = doc(db, 'users', uid, 'chats', chatId);
  const msgRef = doc(db, 'users', uid, 'chats', chatId, 'messages', msgId);
  try {
    await runTransaction(db, async (tx) => {
      const chatSnap = await tx.get(chatRef);
      if (!chatSnap.exists()) return;
      const curUnread = Number((chatSnap.data() as Chat).unread || 0);
      tx.set(msgRef, {
        id: msgId,
        ownerId: uid,
        chatId,
        from,
        text,
        status,
        star: false,
        reactions: [],
        ts,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(chatRef, {
        lastMessageText: clampStr(text, 500),
        lastMessageTs: ts,
        unread: Math.max(0, Math.min(10000, curUnread + unreadIncrement)),
        updatedAt: serverTimestamp(),
      });
    });
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/chats/${chatId}/messages/${msgId}`);
  }
}

export async function updateMessageStatus(
  uid: string,
  chatId: string,
  messageId: string,
  status: 'sent' | 'delivered' | 'read'
): Promise<void> {
  const path = `users/${uid}/chats/${chatId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'chats', chatId, 'messages', messageId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMessageStar(
  uid: string,
  chatId: string,
  messageId: string,
  star: boolean
): Promise<void> {
  const path = `users/${uid}/chats/${chatId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'chats', chatId, 'messages', messageId), {
      star,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMessageReaction(
  uid: string,
  chatId: string,
  messageId: string,
  currentReactions: string[] | undefined,
  rawEmoji: string
): Promise<void> {
  const emoji = clampStr(rawEmoji, 16);
  if (!emoji) return;
  const existing = Array.isArray(currentReactions) ? currentReactions : [];
  const next = existing.includes(emoji)
    ? existing.filter((e) => e !== emoji)
    : [...existing, emoji].slice(0, 8);
  const path = `users/${uid}/chats/${chatId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'chats', chatId, 'messages', messageId), {
      reactions: next,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChatMessage(
  uid: string,
  chatId: string,
  messageId: string
): Promise<void> {
  const path = `users/${uid}/chats/${chatId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'chats', chatId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearChatMessages(uid: string, chatId: string): Promise<void> {
  const path = `users/${uid}/chats/${chatId}/messages`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'chats', chatId, 'messages'), where('ownerId', '==', uid))
    );
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    batch.update(doc(db, 'users', uid, 'chats', chatId), {
      lastMessageText: '',
      lastMessageTs: Date.now(),
      unread: 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteChat(uid: string, chatId: string): Promise<void> {
  const path = `users/${uid}/chats/${chatId}`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'chats', chatId, 'messages'), where('ownerId', '==', uid))
    );
    if (!snap.empty) {
      const msgBatch = writeBatch(db);
      snap.docs.forEach((d) => msgBatch.delete(d.ref));
      await msgBatch.commit();
    }
    await deleteDoc(doc(db, 'users', uid, 'chats', chatId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllChats(uid: string, chatIds: string[]): Promise<void> {
  for (const chatId of chatIds) {
    await clearChatMessages(uid, chatId);
  }
}

export async function resetAvoData(
  uid: string,
  displayName: string,
  existingChatIds: string[]
): Promise<void> {
  for (const chatId of existingChatIds) {
    await deleteChat(uid, chatId);
  }
  await updateSettings(
    uid,
    {
      ...DEFAULT_SETTINGS,
      name: clampStr(displayName, 40, DEFAULT_SETTINGS.name),
    },
    true
  );
  await seedStarterChats(uid);
}

export async function deleteUserAccountData(uid: string, chatIds: string[]): Promise<void> {
  for (const chatId of chatIds) {
    await deleteChat(uid, chatId);
  }
  await clearAiMessages(uid);
  try {
    const taskSnap = await getDocs(
      query(collection(db, 'users', uid, 'focusTasks'), where('ownerId', '==', uid))
    );
    const batch = writeBatch(db);
    taskSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'focusStats', 'summary'));
    batch.delete(doc(db, 'users', uid, 'private', 'account'));
    batch.delete(doc(db, 'gameScores', uid));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

// ---- Feed Mutations ----

export async function createFeedPost(
  uid: string,
  username: string,
  themeIndex: number,
  rawCaption: string
): Promise<void> {
  const postId = makeId('post');
  const caption = clampStr(rawCaption, 500);
  if (!caption) return;
  const theme = FEED_THEMES[themeIndex] || FEED_THEMES[0];
  const path = `posts/${postId}`;
  try {
    await setDoc(doc(db, 'posts', postId), {
      id: postId,
      authorId: uid,
      username: clampStr(username, 40, 'You'),
      emoji: theme[0],
      themeIndex: Math.max(0, Math.min(10, themeIndex)),
      caption,
      likesCount: 0,
      visibility: 'public',
      ts: Date.now(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function togglePostLike(uid: string, postId: string): Promise<void> {
  const postRef = doc(db, 'posts', postId);
  const likeRef = doc(db, 'posts', postId, 'likes', uid);
  const path = `posts/${postId}/likes/${uid}`;
  try {
    await runTransaction(db, async (tx) => {
      const postSnap = await tx.get(postRef);
      if (!postSnap.exists()) return;
      const likeSnap = await tx.get(likeRef);
      const currentLikes = Number((postSnap.data() as FeedPost).likesCount || 0);
      if (likeSnap.exists()) {
        tx.delete(likeRef);
        tx.update(postRef, {
          likesCount: Math.max(0, currentLikes - 1),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(likeRef, {
          userId: uid,
          postId,
          createdAt: serverTimestamp(),
        });
        tx.update(postRef, {
          likesCount: currentLikes + 1,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addPostComment(
  uid: string,
  postId: string,
  username: string,
  rawText: string
): Promise<void> {
  const commentId = makeId('cm');
  const text = clampStr(rawText, 400);
  if (!text) return;
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    await setDoc(doc(db, 'posts', postId, 'comments', commentId), {
      id: commentId,
      postId,
      authorId: uid,
      username: clampStr(username, 40, 'You'),
      text,
      visibility: 'public',
      ts: Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFeedPost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Game Score Mutations ----

export async function recordGameRun(
  uid: string,
  username: string,
  wave: number,
  slain: number,
  isGameOver: boolean
): Promise<void> {
  const scoreRef = doc(db, 'gameScores', uid);
  const path = `gameScores/${uid}`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(scoreRef);
      const safeName = clampStr(username, 40, 'Warrior');
      if (!snap.exists()) {
        tx.set(scoreRef, {
          uid,
          username: safeName,
          bestWave: Math.max(1, wave),
          bestSlain: Math.max(0, slain),
          totalSlain: Math.max(0, slain),
          gamesPlayed: isGameOver ? 1 : 0,
          visibility: 'public',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const prev = snap.data() as GameScore;
        tx.update(scoreRef, {
          username: safeName,
          bestWave: Math.max(prev.bestWave, wave),
          bestSlain: Math.max(prev.bestSlain, slain),
          totalSlain: isGameOver ? prev.totalSlain + slain : prev.totalSlain,
          gamesPlayed: isGameOver ? prev.gamesPlayed + 1 : prev.gamesPlayed,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Street Smart AI Mutations ----

export async function addAiMessage(
  uid: string,
  role: 'user' | 'assistant',
  rawText: string,
  rawSources: AiSource[] = [],
  rawQueries: string[] = []
): Promise<string> {
  const msgId = makeId('ai');
  const text = clampStr(rawText, 12000);
  if (!text) return '';
  const sources: AiSource[] = [];
  for (const s of rawSources || []) {
    if (sources.length >= 12) break;
    const uri = sanitizeHttpUrl(s?.uri || '');
    if (!uri) continue;
    sources.push({
      title: clampStr(s?.title || uri, 200, uri),
      uri,
    });
  }
  const queries = (rawQueries || [])
    .map((q) => clampStr(q, 200))
    .filter(Boolean)
    .slice(0, 8);
  const path = `users/${uid}/aiMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'aiMessages', msgId), {
      id: msgId,
      ownerId: uid,
      role,
      text,
      sources,
      queries,
      ts: Date.now(),
      createdAt: serverTimestamp(),
    });
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearAiMessages(uid: string): Promise<void> {
  const path = `users/${uid}/aiMessages`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'aiMessages'), where('ownerId', '==', uid))
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Avocus Focus Tasks & Stats ----

async function seedStarterFocusIfEmpty(uid: string): Promise<void> {
  const tasksRef = collection(db, 'users', uid, 'focusTasks');
  try {
    const snap = await getDocs(query(tasksRef, where('ownerId', '==', uid)));
    if (!snap.empty) return;
    const now = Date.now();
    const starters: Array<{ id: string; title: string; tag: FocusTaskTag; done: boolean; offset: number }> = [
      { id: 'ft_1', title: 'Develop Avocus Logo', tag: 'Urgent', done: true, offset: 1 },
      { id: 'ft_2', title: 'User Persona Research', tag: 'High', done: true, offset: 2 },
      { id: 'ft_3', title: 'UI Prototype Review', tag: 'High', done: false, offset: 3 },
      { id: 'ft_4', title: 'Team Sprint Planning', tag: 'Focus', done: false, offset: 4 },
    ];
    const batch = writeBatch(db);
    for (const s of starters) {
      batch.set(doc(db, 'users', uid, 'focusTasks', s.id), {
        id: s.id,
        ownerId: uid,
        title: s.title,
        tag: s.tag,
        done: s.done,
        ts: now + s.offset,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const statsRef = doc(db, 'users', uid, 'focusStats', 'summary');
    const statsSnap = await getDoc(statsRef);
    if (!statsSnap.exists()) {
      batch.set(statsRef, {
        uid,
        sessionsCompleted: 0,
        minutesFocused: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/focusTasks`);
  }
}

export async function addFocusTask(
  uid: string,
  rawTitle: string,
  tag: FocusTaskTag = 'Focus'
): Promise<void> {
  const taskId = makeId('ft');
  const title = clampStr(rawTitle, 160);
  if (!title) return;
  const path = `users/${uid}/focusTasks/${taskId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'focusTasks', taskId), {
      id: taskId,
      ownerId: uid,
      title,
      tag,
      done: false,
      ts: Date.now(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleFocusTask(
  uid: string,
  taskId: string,
  done: boolean
): Promise<void> {
  const path = `users/${uid}/focusTasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'focusTasks', taskId), {
      done,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFocusTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/focusTasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'focusTasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordFocusSession(uid: string, minutes: number): Promise<void> {
  const statsRef = doc(db, 'users', uid, 'focusStats', 'summary');
  const path = `users/${uid}/focusStats/summary`;
  const addMins = Math.max(1, Math.min(180, Math.round(minutes)));
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(statsRef);
      if (!snap.exists()) {
        tx.set(statsRef, {
          uid,
          sessionsCompleted: 1,
          minutesFocused: addMins,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const prev = snap.data() as FocusStats;
        tx.update(statsRef, {
          sessionsCompleted: Math.max(0, (prev.sessionsCompleted || 0) + 1),
          minutesFocused: Math.max(0, (prev.minutesFocused || 0) + addMins),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
