export type ThemeOption = 'System' | 'Light' | 'Dark';
export type WallOption = 'Dark Blue' | 'Ocean' | 'Navy' | 'Slate' | 'Midnight';
export type FontOption = 'Small' | 'Medium' | 'Large';
export type LastSeenOption = 'Everyone' | 'My contacts' | 'Nobody';
export type DisappearOption = 'Off' | '24 hours' | '7 days';

export interface UserSettings {
  theme: ThemeOption;
  wall: WallOption;
  font: FontOption;
  enterSend: boolean;
  receipts: boolean;
  lastSeen: LastSeenOption;
  typing: boolean;
  disappear: DisappearOption;
  sounds: boolean;
  preview: boolean;
  name: string;
  about: string;
}

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  about: string;
  avatarColor: string;
}

export interface UserPrivateAccount {
  uid: string;
  email: string;
  dob: string;
  termsAccepted: boolean;
  settings: UserSettings;
  seenStories: string[];
  likedTrackIds: string[];
  currentTrackId: string;
  volume: number;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  chatId: string;
  from: 'in' | 'out';
  text: string;
  status: 'sent' | 'delivered' | 'read';
  star: boolean;
  reactions?: string[];
  ts: number;
}

export interface Chat {
  id: string;
  ownerId: string;
  name: string;
  about: string;
  muted: boolean;
  archived: boolean;
  blocked: boolean;
  unread: number;
  disappear: DisappearOption;
  lastMessageText: string;
  lastMessageTs: number;
}

export interface MusicTrack {
  id: string;
  visibility: 'public';
  title: string;
  artist: string;
  playlist: string;
  duration: number;
  icon: string;
  bg: string;
  freq: number;
  sortOrder: number;
}

export interface FeedPost {
  id: string;
  authorId: string;
  username: string;
  emoji: string;
  themeIndex: number;
  caption: string;
  likesCount: number;
  visibility: 'public';
  ts: number;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  username: string;
  text: string;
  visibility: 'public';
  ts: number;
}

export interface GameScore {
  uid: string;
  username: string;
  bestWave: number;
  bestSlain: number;
  totalSlain: number;
  gamesPlayed: number;
  visibility: 'public';
}

export interface AiSource {
  title: string;
  uri: string;
}

export interface AiMessage {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  text: string;
  sources: AiSource[];
  queries: string[];
  ts: number;
}

export type FocusTaskTag = 'Urgent' | 'High' | 'Focus' | 'Deep Work' | 'Research' | 'Design';

export interface FocusTask {
  id: string;
  ownerId: string;
  title: string;
  tag: FocusTaskTag;
  done: boolean;
  ts: number;
}

export interface FocusStats {
  uid: string;
  sessionsCompleted: number;
  minutesFocused: number;
}

export type AppSection = 'chat' | 'music' | 'feed' | 'game' | 'ai' | 'focus';
export type SidebarView = 'chats' | 'arch' | 'star' | 'set';
