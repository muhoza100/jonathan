import { MusicTrack, UserSettings } from './types';

export const COL = ['#2ec4a0', '#a06cf0', '#ef6a6a', '#f0a940', '#6a7cf0', '#3bb0e0'];

export const WALL: Record<string, string> = {
  'Dark Blue': '',
  Ocean: '#0d3b66',
  Navy: '#0b1f3a',
  Slate: '#1b2430',
  Midnight: '#06090c',
};

export const REPLIES = [
  'Sounds good!',
  'Haha, nice 😄',
  'Let me check and get back to you.',
  'Can we talk later today?',
  'Perfect, thanks!',
  'Send me the details.',
  'On my way 🚶',
  'Got it 👍',
];

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'Dark',
  wall: 'Dark Blue',
  font: 'Medium',
  enterSend: true,
  receipts: true,
  lastSeen: 'Everyone',
  typing: true,
  disappear: 'Off',
  sounds: true,
  preview: true,
  name: 'You',
  about: 'Hey there! I am using Vesper.',
};

export const STARTER_CHATS = [
  {
    id: 'chat_1',
    name: 'Alex',
    about: 'Busy',
    unread: 0,
    msgs: [
      { id: 'msg_1', from: 'in' as const, text: 'Hey! Are we still meeting later today?', offset: -7200000 },
      { id: 'msg_2', from: 'out' as const, text: 'Yes, 2 PM works great for me.', offset: -7100000 },
    ],
  },
  {
    id: 'chat_2',
    name: 'Design Team',
    about: 'Sarah, Liam, You',
    unread: 1,
    msgs: [
      { id: 'msg_3', from: 'in' as const, text: 'Uploaded the new desktop mockups.', offset: -86400000 },
    ],
  },
  {
    id: 'chat_3',
    name: 'Sam',
    about: 'At the gym',
    unread: 0,
    msgs: [
      { id: 'msg_4', from: 'in' as const, text: 'Thanks for sending over the files!', offset: -90000000 },
    ],
  },
];

export const DEFAULT_TRACKS: MusicTrack[] = [
  {
    id: 'track_1',
    visibility: 'public',
    title: 'Midnight Synth',
    artist: 'Neon Pulse',
    playlist: 'Late Night Drive',
    duration: 195,
    icon: '🌆',
    bg: 'linear-gradient(135deg,#0b2f66,#58d6dc)',
    freq: 261.63,
    sortOrder: 0,
  },
  {
    id: 'track_2',
    visibility: 'public',
    title: 'Deep Focus',
    artist: 'Binary Waves',
    playlist: 'Focus & Code',
    duration: 224,
    icon: '🎧',
    bg: 'linear-gradient(135deg,#0d3b66,#4cc9f0)',
    freq: 293.66,
    sortOrder: 1,
  },
  {
    id: 'track_3',
    visibility: 'public',
    title: 'Solar Flare',
    artist: 'Horizon',
    playlist: 'Liked Songs',
    duration: 182,
    icon: '☀️',
    bg: 'linear-gradient(135deg,#12356b,#4aa8f5)',
    freq: 329.63,
    sortOrder: 2,
  },
  {
    id: 'track_4',
    visibility: 'public',
    title: 'Rain on Glass',
    artist: 'Lo-Fi Lab',
    playlist: 'Focus & Code',
    duration: 168,
    icon: '🌧️',
    bg: 'linear-gradient(135deg,#1d2b6b,#8aa0f7)',
    freq: 349.23,
    sortOrder: 3,
  },
  {
    id: 'track_5',
    visibility: 'public',
    title: 'Electric Dreams',
    artist: 'Kavinsky Tribute',
    playlist: 'Late Night Drive',
    duration: 210,
    icon: '🏎️',
    bg: 'linear-gradient(135deg,#0b4a6b,#5fe0ec)',
    freq: 392,
    sortOrder: 4,
  },
  {
    id: 'track_6',
    visibility: 'public',
    title: 'Morning Coffee',
    artist: 'Acoustic Brew',
    playlist: 'Liked Songs',
    duration: 154,
    icon: '☕',
    bg: 'linear-gradient(135deg,#16407a,#7aeaea)',
    freq: 440,
    sortOrder: 5,
  },
];

export const FEED_THEMES: [string, string, string][] = [
  ['🏔️', 'linear-gradient(135deg,#0b2f66,#58d6dc)', 'Alpine Morning'],
  ['☕', 'linear-gradient(135deg,#0d3b66,#4cc9f0)', 'Espresso Bar'],
  ['🌆', 'linear-gradient(135deg,#1a0b2e,#ff5d8f)', 'City Sunset'],
  ['🌿', 'linear-gradient(135deg,#0b4a6b,#5fe0ec)', 'Botanical Walk'],
];

export const STORIES: [string, string][] = [
  ['alex_dev', '🧑‍💻'],
  ['maya.travels', '✈️'],
  ['studio.nord', '🎨'],
  ['chef_marco', '🍝'],
  ['luna.codes', '🚀'],
];

export const STARTER_POSTS = [
  {
    id: 'post_starter_1',
    username: 'maya.travels',
    emoji: '✈️',
    themeIndex: 0,
    caption: 'First light above the clouds.',
    offset: -7200000,
  },
  {
    id: 'post_starter_2',
    username: 'chef_marco',
    emoji: '🍝',
    themeIndex: 1,
    caption: 'Sunday pasta, no rules.',
    offset: -18000000,
  },
];

export const TTL: Record<string, number> = {
  Off: 0,
  '24 hours': 86400000,
  '7 days': 604800000,
};
