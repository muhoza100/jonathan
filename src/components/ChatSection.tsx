import React, { useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { COL, DEFAULT_SETTINGS, REPLIES, TTL } from '../constants';
import { auth } from '../firebase';
import {
  clearAllChats,
  clearChatMessages,
  createChat,
  deleteChat,
  deleteChatMessage,
  deleteUserAccountData,
  resetAvoData,
  sendChatMessage,
  toggleMessageReaction,
  toggleMessageStar,
  unblockAllChats,
  updateChatField,
  updateMessageStatus,
  updateSettings,
} from '../services/db';
import {
  Chat,
  ChatMessage,
  DisappearOption,
  FontOption,
  LastSeenOption,
  MusicTrack,
  SidebarView,
  ThemeOption,
  UserPrivateAccount,
  UserSettings,
  WallOption,
} from '../types';
import { ModalConfig } from './DialogModal';
import { Icon } from './Icons';

function formatTimeShort(ts: number): string {
  const d = new Date(ts);
  const n = new Date();
  return d.toDateString() === n.toDateString()
    ? d.toTimeString().slice(0, 5)
    : n.getTime() - d.getTime() < 172800000
      ? 'Yesterday'
      : d.toLocaleDateString();
}

function hashIdNum(id: string): number {
  let acc = 0;
  for (let i = 0; i < id.length; i++) acc = (acc + id.charCodeAt(i)) % 997;
  return acc;
}

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '🙏'];

export interface ChatSectionProps {
  uid: string;
  account: UserPrivateAccount;
  chats: Chat[];
  messagesByChat: Record<string, ChatMessage[]>;
  view: SidebarView;
  activeChatId: string | null;
  setActiveChatId: (id: string | null) => void;
  onModal: (cfg: ModalConfig) => void;
  currentTrack: MusicTrack | null;
  musicPlaying: boolean;
  onMiniToggle: () => void;
  onMiniNext: () => void;
  chatLockedDuringFocus?: boolean;
}

export function ChatSection({
  uid,
  account,
  chats,
  messagesByChat,
  view,
  activeChatId,
  setActiveChatId,
  onModal,
  currentTrack,
  musicPlaying,
  onMiniToggle,
  onMiniNext,
  chatLockedDuringFocus = false,
}: ChatSectionProps) {
  const [search, setSearch] = useState('');
  const [msgSearch, setMsgSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerMsgId, setPickerMsgId] = useState<string | null>(null);
  const [typingChatId, setTypingChatId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState(account.settings.name);
  const [aboutInput, setAboutInput] = useState(account.settings.about);

  const msgsEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeChatIdRef = useRef<string | null>(activeChatId);
  activeChatIdRef.current = activeChatId;

  const settings = account.settings;

  useEffect(() => {
    setNameInput(settings.name);
    setAboutInput(settings.about);
  }, [settings.name, settings.about]);

  useEffect(() => {
    setMsgSearch('');
    setPickerMsgId(null);
  }, [activeChatId]);

  const liveMsgs = (chat: Chat): ChatMessage[] => {
    const all = messagesByChat[chat.id] || [];
    const t = TTL[chat.disappear];
    return t ? all.filter((m) => Date.now() - m.ts < t) : all;
  };

  const lastOf = (chat: Chat): ChatMessage | undefined => {
    const list = liveMsgs(chat);
    return list[list.length - 1];
  };

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) || null,
    [chats, activeChatId]
  );

  const activeMsgs = useMemo(
    () => (activeChat ? liveMsgs(activeChat) : []),
    [activeChat, messagesByChat]
  );

  const trimmedMsgSearch = msgSearch.trim();
  const displayedMsgs = useMemo(() => {
    const q = trimmedMsgSearch.toLowerCase();
    if (!q) return activeMsgs;
    return activeMsgs.filter((m) => m.text.toLowerCase().includes(q));
  }, [activeMsgs, trimmedMsgSearch]);

  function renderHighlightedText(text: string, query: string): React.ReactNode {
    if (!query) return text;
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const parts: React.ReactNode[] = [];
    let start = 0;
    let idx = lowerText.indexOf(lowerQuery, start);
    let keyIdx = 0;
    while (idx !== -1) {
      if (idx > start) parts.push(text.slice(start, idx));
      parts.push(
        <mark key={keyIdx++} className="m-hl">
          {text.slice(idx, idx + query.length)}
        </mark>
      );
      start = idx + query.length;
      idx = lowerText.indexOf(lowerQuery, start);
    }
    if (start < text.length) parts.push(text.slice(start));
    return parts;
  }

  useEffect(() => {
    if (msgsEndRef.current) {
      msgsEndRef.current.scrollTop = msgsEndRef.current.scrollHeight;
    }
  }, [activeChatId, activeMsgs.length]);

  useEffect(() => {
    if (!menuOpen && !pickerMsgId) return;
    const onDocClick = () => {
      setMenuOpen(false);
      setPickerMsgId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setPickerMsgId(null);
      }
    };
    window.addEventListener('click', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, pickerMsgId]);

  function openChat(id: string) {
    setActiveChatId(id);
    setMenuOpen(false);
    document.body.classList.add('open');
    const target = chats.find((c) => c.id === id);
    if (target && target.unread > 0) {
      updateChatField(uid, id, { unread: 0 });
    }
    setTimeout(() => inputRef.current?.focus(), 40);
  }

  function beep() {
    if (!settings.sounds) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const a = new AC();
      const o = a.createOscillator();
      const g = a.createGain();
      o.connect(g);
      g.connect(a.destination);
      o.frequency.value = 660;
      g.gain.value = 0.05;
      o.start();
      o.stop(a.currentTime + 0.12);
    } catch {
      // ignore audio context errors
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChat || activeChat.blocked || chatLockedDuringFocus) return;
    const text = draft.trim();
    if (!text) return;
    setDraft('');

    const targetChat = activeChat;
    const msgId = await sendChatMessage(uid, targetChat.id, text, 'out', 'sent', 0);
    if (!msgId) return;

    setTimeout(() => {
      updateMessageStatus(uid, targetChat.id, msgId, 'delivered').catch(() => {});
    }, 500);

    setTimeout(() => {
      setTypingChatId(targetChat.id);
    }, 1100);

    setTimeout(async () => {
      setTypingChatId((prev) => (prev === targetChat.id ? null : prev));
      await updateMessageStatus(uid, targetChat.id, msgId, 'read').catch(() => {});
      const replyText = REPLIES[(Math.random() * REPLIES.length) | 0];
      const unreadInc = activeChatIdRef.current !== targetChat.id ? 1 : 0;
      await sendChatMessage(uid, targetChat.id, replyText, 'in', 'read', unreadInc).catch(() => {});
      if (!targetChat.muted) beep();
    }, 2600);
  }

  function handleNewChat() {
    const qVal = search.trim();
    if (qVal) {
      setSearch('');
      createChat(uid, qVal, settings.disappear).then((newId) => openChat(newId));
      return;
    }
    onModal({
      kind: 'prompt',
      title: 'New chat',
      placeholder: 'Contact name',
      confirmLabel: 'Start chat',
      onSubmit: (name) => {
        createChat(uid, name, settings.disappear).then((newId) => openChat(newId));
      },
    });
  }

  function saveSettingPatch(patch: Partial<UserSettings>, syncProfile = false) {
    const next: UserSettings = { ...settings, ...patch };
    updateSettings(uid, next, syncProfile);
  }

  const starredItems = useMemo(() => {
    const items: { chat: Chat; msg: ChatMessage }[] = [];
    chats.forEach((c) => {
      liveMsgs(c)
        .filter((m) => m.star)
        .forEach((m) => items.push({ chat: c, msg: m }));
    });
    return items.sort((a, b) => b.msg.ts - a.msg.ts);
  }, [chats, messagesByChat]);

  const filteredChats = useMemo(() => {
    const q = search.toLowerCase();
    return chats
      .filter((c) => c.archived === (view === 'arch') && c.name.toLowerCase().includes(q))
      .sort((a, b) => {
        const la = lastOf(a)?.ts ?? a.lastMessageTs ?? 0;
        const lb = lastOf(b)?.ts ?? b.lastMessageTs ?? 0;
        return lb - la;
      });
  }, [chats, view, search, messagesByChat]);

  function getStatus(chat: Chat): string {
    if (chat.blocked) return 'blocked';
    if (typingChatId === chat.id && settings.typing) return 'typing…';
    if (settings.lastSeen === 'Nobody') return '';
    return hashIdNum(chat.id) % 2 ? 'online' : 'last seen today at 08:40';
  }

  const sidebarTitle = {
    chats: 'Chats',
    arch: 'Archived',
    star: 'Starred',
    set: 'Settings',
  }[view];

  const blockedChats = chats.filter((c) => c.blocked);

  return (
    <>
      <aside className="side">
        <div className="sh">
          <h2 id="sTitle">{sidebarTitle}</h2>
          {view === 'chats' && (
            <button id="newBtn" type="button" onClick={handleNewChat}>
              New chat
            </button>
          )}
        </div>

        {view !== 'set' && (
          <div className="search" id="searchWrap">
            <input
              id="q"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search or start new chat"
              aria-label="Search chats"
            />
          </div>
        )}

        <div className="list" id="list">
          {view === 'set' ? (
            <>
              <div className="grp">Account</div>
              <div className="si">
                <div>
                  <div>Signed in as</div>
                  <div className="sub">
                    {settings.name} · {account.email}
                  </div>
                </div>
                <button
                  type="button"
                  className="send"
                  style={{ padding: '6px 12px', background: 'var(--head)', color: 'var(--t1)' }}
                  onClick={() => signOut(auth)}
                >
                  Sign out
                </button>
              </div>
              <div className="si">
                <div>
                  <div>Delete account</div>
                  <div className="sub">Removes this account and its data from the database</div>
                </div>
                <button
                  type="button"
                  className="send"
                  style={{ padding: '6px 12px', background: 'var(--head)', color: 'var(--t1)' }}
                  onClick={() =>
                    onModal({
                      kind: 'confirm',
                      title: 'Delete account',
                      message: 'Delete your account and all its chats, messages, and data?',
                      confirmLabel: 'Delete',
                      onConfirm: async () => {
                        await deleteUserAccountData(
                          uid,
                          chats.map((c) => c.id)
                        );
                        await signOut(auth);
                      },
                    })
                  }
                >
                  Delete
                </button>
              </div>

              <div className="grp">Profile</div>
              <div className="si">
                <div>
                  <div>Name</div>
                  <div className="sub">Shown to contacts</div>
                </div>
                <input
                  type="text"
                  value={nameInput}
                  maxLength={40}
                  onChange={(e) => setNameInput(e.target.value)}
                  onBlur={() => {
                    const next = nameInput.trim() || DEFAULT_SETTINGS.name;
                    setNameInput(next);
                    if (next !== settings.name) saveSettingPatch({ name: next }, true);
                  }}
                />
              </div>
              <div className="si">
                <div>
                  <div>About</div>
                </div>
                <input
                  type="text"
                  value={aboutInput}
                  maxLength={160}
                  onChange={(e) => setAboutInput(e.target.value)}
                  onBlur={() => {
                    const next = aboutInput.trim();
                    setAboutInput(next);
                    if (next !== settings.about) saveSettingPatch({ about: next }, true);
                  }}
                />
              </div>

              <div className="grp">Privacy</div>
              <div className="si">
                <div>
                  <div>Last seen &amp; online</div>
                  <div className="sub">Who can see when you were online</div>
                </div>
                <select
                  value={settings.lastSeen}
                  onChange={(e) =>
                    saveSettingPatch({ lastSeen: e.target.value as LastSeenOption })
                  }
                >
                  <option>Everyone</option>
                  <option>My contacts</option>
                  <option>Nobody</option>
                </select>
              </div>
              <div className="si">
                <div>
                  <div>Read receipts</div>
                  <div className="sub">Off hides blue ticks for you and others</div>
                </div>
                <button
                  type="button"
                  className="sw"
                  role="switch"
                  aria-checked={settings.receipts}
                  onClick={() => saveSettingPatch({ receipts: !settings.receipts })}
                />
              </div>
              <div className="si">
                <div>
                  <div>Typing indicator</div>
                  <div className="sub">Show when someone is typing</div>
                </div>
                <button
                  type="button"
                  className="sw"
                  role="switch"
                  aria-checked={settings.typing}
                  onClick={() => saveSettingPatch({ typing: !settings.typing })}
                />
              </div>
              <div className="si">
                <div>
                  <div>Default disappearing messages</div>
                  <div className="sub">Applies to new chats</div>
                </div>
                <select
                  value={settings.disappear}
                  onChange={(e) =>
                    saveSettingPatch({ disappear: e.target.value as DisappearOption })
                  }
                >
                  <option>Off</option>
                  <option>24 hours</option>
                  <option>7 days</option>
                </select>
              </div>
              <div className="si">
                <div>
                  <div>Blocked contacts</div>
                  <div className="sub">
                    {blockedChats.length ? blockedChats.map((c) => c.name).join(', ') : 'None'}
                  </div>
                </div>
                <button
                  type="button"
                  className="send"
                  style={{ padding: '6px 12px', background: 'var(--head)', color: 'var(--t1)' }}
                  onClick={() =>
                    unblockAllChats(
                      uid,
                      blockedChats.map((c) => c.id)
                    )
                  }
                >
                  Unblock all
                </button>
              </div>

              <div className="grp">Chats</div>
              <div className="si">
                <div>
                  <div>Theme</div>
                </div>
                <select
                  value={settings.theme}
                  onChange={(e) => saveSettingPatch({ theme: e.target.value as ThemeOption })}
                >
                  <option>System</option>
                  <option>Light</option>
                  <option>Dark</option>
                </select>
              </div>
              <div className="si">
                <div>
                  <div>Wallpaper</div>
                </div>
                <select
                  value={settings.wall}
                  onChange={(e) => saveSettingPatch({ wall: e.target.value as WallOption })}
                >
                  <option>Dark Blue</option>
                  <option>Ocean</option>
                  <option>Navy</option>
                  <option>Slate</option>
                  <option>Midnight</option>
                </select>
              </div>
              <div className="si">
                <div>
                  <div>Font size</div>
                </div>
                <select
                  value={settings.font}
                  onChange={(e) => saveSettingPatch({ font: e.target.value as FontOption })}
                >
                  <option>Small</option>
                  <option>Medium</option>
                  <option>Large</option>
                </select>
              </div>
              <div className="si">
                <div>
                  <div>Enter is send</div>
                  <div className="sub">Off: Enter does nothing, use Send</div>
                </div>
                <button
                  type="button"
                  className="sw"
                  role="switch"
                  aria-checked={settings.enterSend}
                  onClick={() => saveSettingPatch({ enterSend: !settings.enterSend })}
                />
              </div>

              <div className="grp">Notifications</div>
              <div className="si">
                <div>
                  <div>Message sounds</div>
                </div>
                <button
                  type="button"
                  className="sw"
                  role="switch"
                  aria-checked={settings.sounds}
                  onClick={() => saveSettingPatch({ sounds: !settings.sounds })}
                />
              </div>
              <div className="si">
                <div>
                  <div>Show previews</div>
                  <div className="sub">Off shows “New message” in the list</div>
                </div>
                <button
                  type="button"
                  className="sw"
                  role="switch"
                  aria-checked={settings.preview}
                  onClick={() => saveSettingPatch({ preview: !settings.preview })}
                />
              </div>

              <div className="grp">Storage and data</div>
              <div className="si">
                <div>
                  <div>Clear all chats</div>
                  <div className="sub">Deletes every message, keeps contacts</div>
                </div>
                <button
                  type="button"
                  className="send"
                  style={{ padding: '6px 12px', background: 'var(--head)', color: 'var(--t1)' }}
                  onClick={() =>
                    onModal({
                      kind: 'confirm',
                      title: 'Clear all chats',
                      message: 'Delete all messages in every chat?',
                      confirmLabel: 'Clear',
                      onConfirm: () =>
                        clearAllChats(
                          uid,
                          chats.map((c) => c.id)
                        ),
                    })
                  }
                >
                  Clear
                </button>
              </div>
              <div className="si">
                <div>
                  <div>Reset Vesper</div>
                  <div className="sub">Restores demo chats and default settings</div>
                </div>
                <button
                  type="button"
                  className="send"
                  style={{ padding: '6px 12px', background: 'var(--head)', color: 'var(--t1)' }}
                  onClick={() =>
                    onModal({
                      kind: 'confirm',
                      title: 'Reset Vesper',
                      message: 'Reset all settings and restore demo chats?',
                      confirmLabel: 'Reset',
                      onConfirm: async () => {
                        setActiveChatId(null);
                        await resetAvoData(
                          uid,
                          settings.name,
                          chats.map((c) => c.id)
                        );
                      },
                    })
                  }
                >
                  Reset
                </button>
              </div>

              <div className="grp">Help</div>
              <div className="si">
                <div>
                  <div>About</div>
                  <div className="sub">AVO 1.0. Synced with Firestore. Replies are simulated.</div>
                </div>
                <span />
              </div>
            </>
          ) : view === 'star' ? (
            starredItems.length === 0 ? (
              <div className="empty">
                No starred messages yet.
                <br />
                Hover a message and tap ☆ to star it.
              </div>
            ) : (
              starredItems.map(({ chat, msg }) => (
                <div
                  key={`${chat.id}_${msg.id}`}
                  className="ci"
                  onClick={() => openChat(chat.id)}
                >
                  <div
                    className="av"
                    style={{ background: COL[hashIdNum(chat.id) % COL.length] }}
                  >
                    {chat.name[0]}
                  </div>
                  <div className="cinfo">
                    <div className="ctop">
                      <span className="cn">{chat.name}</span>
                      <span className="ct">{formatTimeShort(msg.ts)}</span>
                    </div>
                    <div className="cp">{msg.text}</div>
                  </div>
                </div>
              ))
            )
          ) : filteredChats.length === 0 ? (
            <div className="empty">
              {view === 'arch'
                ? 'No archived chats.'
                : search
                  ? `No chat found. Press New chat to start one named “${search}”.`
                  : 'No chats yet. Press New chat.'}
            </div>
          ) : (
            filteredChats.map((c) => {
              const last = lastOf(c);
              const previewText = last
                ? settings.preview || c.id === activeChatId
                  ? last.text
                  : 'New message'
                : c.lastMessageText
                  ? settings.preview || c.id === activeChatId
                    ? c.lastMessageText
                    : 'New message'
                  : 'No messages';
              const timeTs = last?.ts || c.lastMessageTs;
              return (
                <div
                  key={c.id}
                  className={`ci${c.id === activeChatId ? ' on' : ''}`}
                  onClick={() => openChat(c.id)}
                >
                  <div
                    className="av"
                    style={{ background: COL[hashIdNum(c.id) % COL.length] }}
                  >
                    {c.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="cinfo">
                    <div className="ctop">
                      <span className="cn">
                        {c.name}
                        {c.muted && (
                          <>
                            {' '}
                            <span className="ct">muted</span>
                          </>
                        )}
                      </span>
                      <span className="ct">{timeTs ? formatTimeShort(timeTs) : ''}</span>
                    </div>
                    <div className="cp">
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {previewText}
                      </span>
                      {c.unread > 0 && <span className="badge">{c.unread}</span>}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="mini">
          <div className="npa" style={{ width: 38, height: 38 }}>
            <Icon name="music" size={18} />
          </div>
          <b id="mnT">
            {currentTrack ? `${currentTrack.title} · ${currentTrack.artist}` : 'Pick a track'}
          </b>
          <button
            type="button"
            className="cb"
            id="mnP"
            aria-label="Play or pause"
            onClick={onMiniToggle}
          >
            <Icon name={musicPlaying ? 'pause' : 'play'} filled size={14} />
          </button>
          <button
            type="button"
            className="cb"
            id="mnN"
            aria-label="Next track"
            onClick={onMiniNext}
          >
            <Icon name="next" filled size={14} />
          </button>
        </div>
      </aside>

      <main className="main">
        {!activeChat ? (
          <div className="none" id="none">
            Select a chat to start messaging.
            <br />
            Your messages sync securely to the database.
          </div>
        ) : (
          <div
            id="pane"
            style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
          >
            <header className="ch">
              <button
                type="button"
                className="back"
                id="back"
                aria-label="Back"
                onClick={() => document.body.classList.remove('open')}
              >
                <Icon name="back" size={20} />
              </button>
              <div
                className="av"
                id="hAv"
                style={{
                  width: 40,
                  height: 40,
                  fontSize: 15,
                  background: COL[hashIdNum(activeChat.id) % COL.length],
                }}
              >
                {activeChat.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="grow">
                <h3 id="hN">{activeChat.name}</h3>
                <p id="hS">{getStatus(activeChat)}</p>
              </div>
              <button
                type="button"
                className="rb"
                id="mBtn"
                aria-label="Chat menu"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((o) => !o);
                }}
              >
                <Icon name="dots" size={20} />
              </button>
              {menuOpen && (
                <div className="menu" id="menu" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => {
                      updateChatField(uid, activeChat.id, { muted: !activeChat.muted });
                      setMenuOpen(false);
                    }}
                  >
                    {activeChat.muted ? 'Unmute notifications' : 'Mute notifications'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateChatField(uid, activeChat.id, { archived: !activeChat.archived });
                      setMenuOpen(false);
                    }}
                  >
                    {activeChat.archived ? 'Unarchive chat' : 'Archive chat'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const opts: DisappearOption[] = ['Off', '24 hours', '7 days'];
                      const next = opts[(opts.indexOf(activeChat.disappear) + 1) % 3];
                      updateChatField(uid, activeChat.id, { disappear: next });
                      setMenuOpen(false);
                    }}
                  >
                    Disappearing: {activeChat.disappear} (change)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateChatField(uid, activeChat.id, { blocked: !activeChat.blocked });
                      setMenuOpen(false);
                    }}
                  >
                    {activeChat.blocked ? 'Unblock' : 'Block'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearChatMessages(uid, activeChat.id);
                      setMenuOpen(false);
                    }}
                  >
                    Clear chat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onModal({
                        kind: 'confirm',
                        title: 'Delete chat',
                        message: `Delete your chat with ${activeChat.name}?`,
                        confirmLabel: 'Delete',
                        onConfirm: async () => {
                          const delId = activeChat.id;
                          setActiveChatId(null);
                          document.body.classList.remove('open');
                          await deleteChat(uid, delId);
                        },
                      });
                    }}
                  >
                    Delete chat
                  </button>
                </div>
              )}
            </header>

            <div className="msg-search">
              <div className="msg-search-box">
                <span className="ms-ic" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    width="15"
                    height="15"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                </span>
                <input
                  id="msgSearch"
                  value={msgSearch}
                  onChange={(e) => setMsgSearch(e.target.value)}
                  placeholder="Search messages in this chat"
                  aria-label="Search messages in this chat"
                />
                {msgSearch && (
                  <button
                    type="button"
                    className="ms-clr"
                    aria-label="Clear message search"
                    onClick={() => setMsgSearch('')}
                  >
                    ✕
                  </button>
                )}
              </div>
              {trimmedMsgSearch && (
                <span className="msg-search-cnt">
                  {displayedMsgs.length} {displayedMsgs.length === 1 ? 'match' : 'matches'}
                </span>
              )}
            </div>

            <div className="msgs" id="msgs" ref={msgsEndRef}>
              {activeChat.disappear !== 'Off' && (
                <div className="sys">Messages disappear after {activeChat.disappear}</div>
              )}
              {trimmedMsgSearch && displayedMsgs.length === 0 ? (
                <div className="empty">No messages match “{trimmedMsgSearch}”.</div>
              ) : (
                displayedMsgs.map((m) => {
                  const reactions = m.reactions || [];
                  const isPickerOpen = pickerMsgId === m.id;
                  return (
                    <div key={m.id} className={`m ${m.from}${isPickerOpen ? ' picker-open' : ''}`}>
                      <div className="m-acts">
                        <button
                          type="button"
                          className="m-act"
                          aria-label="React to message"
                          title="React"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpen(false);
                            setPickerMsgId((prev) => (prev === m.id ? null : m.id));
                          }}
                        >
                          😊
                        </button>
                        <button
                          type="button"
                          className="m-act"
                          aria-label="Message options"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPickerMsgId(null);
                            onModal({
                              kind: 'messageOptions',
                              isStarred: m.star,
                              onToggleStar: () => toggleMessageStar(uid, activeChat.id, m.id, !m.star),
                              onDelete: () => deleteChatMessage(uid, activeChat.id, m.id),
                            });
                          }}
                        >
                          <Icon name="star" filled={m.star} size={13} />
                        </button>
                      </div>
                      {isPickerOpen && (
                        <div className="emoji-picker" onClick={(e) => e.stopPropagation()}>
                          {REACTION_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              className={reactions.includes(emoji) ? 'on' : ''}
                              aria-label={`React with ${emoji}`}
                              onClick={() => {
                                toggleMessageReaction(uid, activeChat.id, m.id, reactions, emoji);
                                setPickerMsgId(null);
                              }}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                      {renderHighlightedText(m.text, trimmedMsgSearch)}
                      {reactions.length > 0 && (
                        <div className="m-reacts">
                          {reactions.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              className="m-react"
                              aria-label={`Toggle reaction ${emoji}`}
                              onClick={() =>
                                toggleMessageReaction(uid, activeChat.id, m.id, reactions, emoji)
                              }
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="meta">
                        {m.star && <Icon name="star" filled size={11} />}
                        <span>{new Date(m.ts).toTimeString().slice(0, 5)}</span>
                        {m.from === 'out' && (
                          <span
                            className={`tk ${m.status === 'read' && settings.receipts ? 'r' : ''}`}
                          >
                            {m.status === 'sent' ? '✓' : '✓✓'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {chatLockedDuringFocus ? (
              <div className="focus-lock-banner">
                <span>🔒</span>
                <span>Chat locked during active Avocus focus session</span>
              </div>
            ) : (
              <form className="comp" id="form" onSubmit={handleSend}>
                <input
                  ref={inputRef}
                  id="inp"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !settings.enterSend) e.preventDefault();
                  }}
                  disabled={activeChat.blocked}
                  placeholder={activeChat.blocked ? 'Unblock to send messages' : 'Type a message'}
                  autoComplete="off"
                  aria-label="Message"
                />
                <button className="send" type="submit">
                  Send
                </button>
              </form>
            )}
          </div>
        )}
      </main>
    </>
  );
}
