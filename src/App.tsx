import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AuthModal } from './components/AuthModal';
import { ChatSection } from './components/ChatSection';
import { DialogModal, ModalConfig } from './components/DialogModal';
import { FeedSection } from './components/FeedSection';
import { FocusSection } from './components/FocusSection';
import { GameSection } from './components/GameSection';
import { AvoLogo, BackgroundArt, Icon } from './components/Icons';
import { MusicSection } from './components/MusicSection';
import { StreetSmartAISection } from './components/StreetSmartAISection';
import { DEFAULT_SETTINGS, DEFAULT_TRACKS, WALL } from './constants';
import { auth } from './firebase';
import {
  ensureUserProvisioned,
  recordFocusSession,
  subscribeAiMessages,
  subscribeChatMessages,
  subscribeChats,
  subscribeFocusStats,
  subscribeFocusTasks,
  subscribeGameScores,
  subscribePosts,
  subscribePrivateAccount,
  subscribeTracks,
  updateMusicPrefs,
} from './services/db';
import {
  AiMessage,
  AppSection,
  Chat,
  ChatMessage,
  FeedPost,
  FocusStats,
  FocusTask,
  FocusTaskTag,
  GameScore,
  MusicTrack,
  SidebarView,
  UserPrivateAccount,
} from './types';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [verifiedTick, setVerifiedTick] = useState(0);
  const [signupMeta, setSignupMeta] = useState<{ username?: string; dob?: string } | undefined>(
    undefined
  );
  const [provisionedUid, setProvisionedUid] = useState<string | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  const [account, setAccount] = useState<UserPrivateAccount | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [messagesByChat, setMessagesByChat] = useState<Record<string, ChatMessage[]>>({});
  const [tracks, setTracks] = useState<MusicTrack[]>(DEFAULT_TRACKS);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [gameScores, setGameScores] = useState<GameScore[]>([]);
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [focusTasks, setFocusTasks] = useState<FocusTask[]>([]);
  const [focusStats, setFocusStats] = useState<FocusStats | null>(null);

  const [appSection, setAppSection] = useState<AppSection>('chat');
  const [sidebarView, setSidebarView] = useState<SidebarView>('chats');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [modalConfig, setModalConfig] = useState<ModalConfig | null>(null);

  // Avocus Focus Timer State
  const [focusPresetMins, setFocusPresetMins] = useState(25);
  const [focusSecondsLeft, setFocusSecondsLeft] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusCategory, setFocusCategory] = useState<FocusTaskTag>('Deep Work');
  const [lockChatDuringFocus, setLockChatDuringFocus] = useState(false);

  // Music Player State
  const [currentTrackIdx, setCurrentTrackIdx] = useState(-1);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [progressSec, setProgressSec] = useState(0);
  const [volume, setVolume] = useState(80);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const volSaveTimerRef = useRef<number | null>(null);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProvisionedUid(null);
        setAccount(null);
        setChats([]);
        setMessagesByChat({});
        setPosts([]);
        setGameScores([]);
        setAiMessages([]);
        setFocusTasks([]);
        setFocusStats(null);
        setFocusRunning(false);
        setActiveChatId(null);
        setMusicPlaying(false);
        setSignupMeta(undefined);
      }
    });
    return unsub;
  }, []);

  const isVerifiedUser = Boolean(firebaseUser && firebaseUser.emailVerified);

  // Provision user & starter data once authenticated and email-verified
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    let cancelled = false;
    setInitError(null);
    ensureUserProvisioned(firebaseUser, signupMeta)
      .then(() => {
        if (!cancelled) setProvisionedUid(firebaseUser.uid);
      })
      .catch((err) => {
        if (!cancelled) {
          setInitError(err instanceof Error ? err.message : 'Failed to initialize database.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, isVerifiedUser, verifiedTick]);

  // Core Firestore real-time subscriptions
  useEffect(() => {
    if (!provisionedUid) return;
    const unsubAccount = subscribePrivateAccount(provisionedUid, setAccount);
    const unsubChats = subscribeChats(provisionedUid, setChats);
    const unsubTracks = subscribeTracks((list) => {
      if (list.length > 0) setTracks(list);
    });
    const unsubPosts = subscribePosts(setPosts);
    const unsubScores = subscribeGameScores(setGameScores);
    const unsubAi = subscribeAiMessages(provisionedUid, setAiMessages);
    const unsubFocusTasks = subscribeFocusTasks(provisionedUid, setFocusTasks);
    const unsubFocusStats = subscribeFocusStats(provisionedUid, setFocusStats);

    return () => {
      unsubAccount();
      unsubChats();
      unsubTracks();
      unsubPosts();
      unsubScores();
      unsubAi();
      unsubFocusTasks();
      unsubFocusStats();
    };
  }, [provisionedUid]);

  // Per-chat message subscriptions
  const chatIdsKey = useMemo(
    () =>
      chats
        .map((c) => c.id)
        .sort()
        .join(','),
    [chats]
  );

  useEffect(() => {
    if (!provisionedUid || !chatIdsKey) {
      setMessagesByChat({});
      return;
    }
    const ids = chatIdsKey.split(',').filter(Boolean);
    const unsubs = ids.map((chatId) =>
      subscribeChatMessages(provisionedUid, chatId, (msgs) => {
        setMessagesByChat((prev) => ({ ...prev, [chatId]: msgs }));
      })
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [provisionedUid, chatIdsKey]);

  // Apply theme, font size, and wallpaper from account settings
  const themeSetting = account?.settings.theme || DEFAULT_SETTINGS.theme;
  const fontSetting = account?.settings.font || DEFAULT_SETTINGS.font;
  const wallSetting = account?.settings.wall || DEFAULT_SETTINGS.wall;

  useEffect(() => {
    const applyTheme = () => {
      const resolved =
        themeSetting === 'System'
          ? window.matchMedia('(prefers-color-scheme:dark)').matches
            ? 'dark'
            : 'light'
          : themeSetting.toLowerCase();
      document.documentElement.dataset.theme = resolved;
    };
    applyTheme();
    document.body.style.setProperty(
      '--fs',
      { Small: '13px', Medium: '14px', Large: '17px' }[fontSetting] || '14px'
    );
    const w = WALL[wallSetting];
    if (w) {
      document.body.style.setProperty('--wall', w);
    } else {
      document.body.style.removeProperty('--wall');
    }
    const mq = window.matchMedia('(prefers-color-scheme:dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [themeSetting, fontSetting, wallSetting]);

  // Avocus focus countdown loop
  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSecondsLeft((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          if (provisionedUid) {
            recordFocusSession(provisionedUid, focusPresetMins).catch(() => {});
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, provisionedUid, focusPresetMins]);

  // Restore saved volume and track from Firestore once
  const restoredMusicRef = useRef(false);
  useEffect(() => {
    if (!account || restoredMusicRef.current) return;
    restoredMusicRef.current = true;
    setVolume(typeof account.volume === 'number' ? account.volume : 80);
    if (account.currentTrackId && tracks.length > 0) {
      const idx = tracks.findIndex((t) => t.id === account.currentTrackId);
      if (idx >= 0) setCurrentTrackIdx(idx);
    }
  }, [account, tracks]);

  // Web Audio music synth loop
  useEffect(() => {
    if (!musicPlaying || currentTrackIdx < 0 || !tracks[currentTrackIdx]) return;

    const playNote = (sec: number) => {
      try {
        if (!audioCtxRef.current) {
          const AC =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtxRef.current = new AC();
        }
        const ac = audioCtxRef.current;
        if (ac.state === 'suspended') ac.resume().catch(() => {});
        const track = tracks[currentTrackIdx];
        const ratio = [1, 1.25, 1.5, 2][Math.floor(sec * 2) % 4];
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.frequency.value = track.freq * ratio;
        gain.gain.setValueAtTime(0.12 * (volume / 100), ac.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.45);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start();
        osc.stop(ac.currentTime + 0.5);
      } catch {
        // ignore audio errors
      }
    };

    playNote(progressSec);
    const id = window.setInterval(() => {
      setProgressSec((prev) => {
        const next = prev + 0.5;
        const track = tracks[currentTrackIdx];
        if (track && next >= track.duration) {
          const nextIdx = (currentTrackIdx + 1) % tracks.length;
          setCurrentTrackIdx(nextIdx);
          persistMusicPrefs(tracks[nextIdx]?.id || '', volume);
          return 0;
        }
        playNote(next);
        return next;
      });
    }, 500);

    return () => window.clearInterval(id);
  }, [musicPlaying, currentTrackIdx, tracks, volume]);

  function persistMusicPrefs(trackId: string, vol: number, likedIds?: string[]) {
    if (!provisionedUid || !account) return;
    updateMusicPrefs(provisionedUid, {
      likedTrackIds: likedIds ?? account.likedTrackIds ?? [],
      currentTrackId: trackId,
      volume: vol,
    }).catch(() => {});
  }

  function handleSelectTrack(idx: number) {
    setCurrentTrackIdx(idx);
    setProgressSec(0);
    setMusicPlaying(true);
    const t = tracks[idx];
    if (t) persistMusicPrefs(t.id, volume);
  }

  function handleTogglePlay() {
    if (currentTrackIdx < 0) {
      handleSelectTrack(0);
      return;
    }
    setMusicPlaying((p) => !p);
  }

  function handleNextTrack() {
    if (!tracks.length) return;
    if (currentTrackIdx < 0) {
      handleSelectTrack(0);
      return;
    }
    handleSelectTrack((currentTrackIdx + 1) % tracks.length);
  }

  function handlePrevTrack() {
    if (!tracks.length) return;
    if (progressSec > 3 && currentTrackIdx >= 0) {
      setProgressSec(0);
      return;
    }
    const prevIdx = (currentTrackIdx - 1 + tracks.length) % tracks.length;
    handleSelectTrack(prevIdx);
  }

  function handleVolumeChange(vol: number) {
    setVolume(vol);
    if (volSaveTimerRef.current) window.clearTimeout(volSaveTimerRef.current);
    volSaveTimerRef.current = window.setTimeout(() => {
      const t = currentTrackIdx >= 0 ? tracks[currentTrackIdx]?.id || '' : '';
      persistMusicPrefs(t, vol);
    }, 300);
  }

  function handleToggleLikeTrack(trackId: string) {
    if (!account) return;
    const prev = account.likedTrackIds || [];
    const next = prev.includes(trackId)
      ? prev.filter((id) => id !== trackId)
      : [...prev, trackId].slice(0, 50);
    const curId = currentTrackIdx >= 0 ? tracks[currentTrackIdx]?.id || '' : '';
    persistMusicPrefs(curId, volume, next);
  }

  const currentTrack = currentTrackIdx >= 0 ? tracks[currentTrackIdx] || null : null;
  const myScore = useMemo(
    () => gameScores.find((s) => s.uid === provisionedUid) || null,
    [gameScores, provisionedUid]
  );

  const effectiveAccount: UserPrivateAccount = account || {
    uid: provisionedUid || '',
    email: firebaseUser?.email || '',
    dob: '',
    termsAccepted: true,
    settings: DEFAULT_SETTINGS,
    seenStories: [],
    likedTrackIds: [],
    currentTrackId: '',
    volume: 80,
  };

  if (initError) {
    throw new Error(initError);
  }

  if (!authReady) {
    return (
      <>
        <BackgroundArt />
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AvoLogo size={64} />
        </div>
      </>
    );
  }

  return (
    <>
      <BackgroundArt />
      <nav className="rail">
        <div>
          <AvoLogo size={38} />
          <button
            type="button"
            className={`rb${appSection === 'chat' && sidebarView === 'chats' ? ' on' : ''}`}
            id="bC"
            title="Chats"
            aria-label="Chats"
            onClick={() => {
              setAppSection('chat');
              setSidebarView('chats');
            }}
          >
            <Icon name="chat" size={20} />
          </button>
          <button
            type="button"
            className={`rb${appSection === 'chat' && sidebarView === 'arch' ? ' on' : ''}`}
            id="bA"
            title="Archived"
            aria-label="Archived"
            onClick={() => {
              setAppSection('chat');
              setSidebarView('arch');
            }}
          >
            <Icon name="archive" size={20} />
          </button>
          <button
            type="button"
            className={`rb${appSection === 'chat' && sidebarView === 'star' ? ' on' : ''}`}
            id="bS"
            title="Starred"
            aria-label="Starred messages"
            onClick={() => {
              setAppSection('chat');
              setSidebarView('star');
            }}
          >
            <Icon name="star" size={20} />
          </button>
          <button
            type="button"
            className={`rb${appSection === 'music' ? ' on' : ''}`}
            id="bM"
            title="Music"
            aria-label="Music"
            onClick={() => {
              setAppSection('music');
              document.body.classList.remove('open');
            }}
          >
            <Icon name="music" size={20} />
          </button>
          <button
            type="button"
            className={`rb${appSection === 'feed' ? ' on' : ''}`}
            id="bF"
            title="Feed"
            aria-label="Feed"
            onClick={() => {
              setAppSection('feed');
              document.body.classList.remove('open');
            }}
          >
            <Icon name="camera" size={20} />
          </button>
          <button
            type="button"
            className={`rb${appSection === 'game' ? ' on' : ''}`}
            id="bX"
            title="Game"
            aria-label="Game"
            onClick={() => {
              setAppSection('game');
              document.body.classList.remove('open');
            }}
          >
            <Icon name="sword" size={20} />
          </button>
          <button
            type="button"
            className={`rb${appSection === 'focus' ? ' on' : ''}`}
            id="bFocus"
            title="Focus"
            aria-label="Focus"
            onClick={() => {
              setAppSection('focus');
              document.body.classList.remove('open');
            }}
          >
            <Icon name="focus" size={20} />
          </button>
          <button
            type="button"
            className={`rb${appSection === 'ai' ? ' on' : ''}`}
            id="bAI"
            title="Street Smart AI"
            aria-label="Street Smart AI"
            onClick={() => {
              setAppSection('ai');
              document.body.classList.remove('open');
            }}
          >
            <Icon name="ai" size={20} />
          </button>
        </div>
        <div>
          <button
            type="button"
            className={`rb${appSection === 'chat' && sidebarView === 'set' ? ' on' : ''}`}
            id="bG"
            title="Settings"
            aria-label="Settings"
            onClick={() => {
              setAppSection('chat');
              setSidebarView('set');
            }}
          >
            <Icon name="gear" size={20} />
          </button>
        </div>
      </nav>

      {appSection === 'chat' && (
        <ChatSection
          uid={provisionedUid || ''}
          account={effectiveAccount}
          chats={chats}
          messagesByChat={messagesByChat}
          view={sidebarView}
          activeChatId={activeChatId}
          setActiveChatId={setActiveChatId}
          onModal={setModalConfig}
          currentTrack={currentTrack}
          musicPlaying={musicPlaying}
          onMiniToggle={handleTogglePlay}
          onMiniNext={handleNextTrack}
          chatLockedDuringFocus={focusRunning && lockChatDuringFocus}
        />
      )}

      {appSection === 'music' && (
        <MusicSection
          tracks={tracks}
          likedTrackIds={effectiveAccount.likedTrackIds}
          currentIndex={currentTrackIdx}
          playing={musicPlaying}
          progressSec={progressSec}
          volume={volume}
          onSelectTrack={handleSelectTrack}
          onTogglePlay={handleTogglePlay}
          onNext={handleNextTrack}
          onPrev={handlePrevTrack}
          onSeek={setProgressSec}
          onVolumeChange={handleVolumeChange}
          onToggleLikeTrack={handleToggleLikeTrack}
        />
      )}

      {appSection === 'feed' && (
        <FeedSection
          uid={provisionedUid || ''}
          displayName={effectiveAccount.settings.name}
          seenStories={effectiveAccount.seenStories}
          posts={posts}
        />
      )}

      <div
        style={{
          display: appSection === 'game' ? 'flex' : 'none',
          flex: 1,
          minWidth: 0,
          minHeight: 0,
        }}
      >
        <GameSection
          uid={provisionedUid || ''}
          displayName={effectiveAccount.settings.name}
          isActive={appSection === 'game'}
          myScore={myScore}
          topScores={gameScores}
        />
      </div>

      {appSection === 'focus' && (
        <FocusSection
          uid={provisionedUid || ''}
          tasks={focusTasks}
          stats={focusStats}
          secondsLeft={focusSecondsLeft}
          isRunning={focusRunning}
          sessionMinutes={focusPresetMins}
          selectedCategory={focusCategory}
          lockChatDuringFocus={lockChatDuringFocus}
          onSelectCategory={setFocusCategory}
          onToggleRun={() => {
            if (focusSecondsLeft === 0) {
              setFocusSecondsLeft(focusPresetMins * 60);
            }
            setFocusRunning((r) => !r);
          }}
          onResetTimer={() => {
            setFocusRunning(false);
            setFocusSecondsLeft(focusPresetMins * 60);
          }}
          onSetPresetMinutes={(mins) => {
            setFocusRunning(false);
            setFocusPresetMins(mins);
            setFocusSecondsLeft(mins * 60);
          }}
          onToggleLockChat={() => setLockChatDuringFocus((v) => !v)}
        />
      )}

      {appSection === 'ai' && (
        <StreetSmartAISection
          uid={provisionedUid || ''}
          messages={aiMessages}
          onModal={setModalConfig}
        />
      )}

      {(!firebaseUser || !firebaseUser.emailVerified) && (
        <AuthModal
          pendingUser={firebaseUser && !firebaseUser.emailVerified ? firebaseUser : null}
          onVerified={() => setVerifiedTick((t) => t + 1)}
          onSignupMeta={(meta) => setSignupMeta(meta)}
        />
      )}
      <DialogModal config={modalConfig} onClose={() => setModalConfig(null)} />
    </>
  );
}
