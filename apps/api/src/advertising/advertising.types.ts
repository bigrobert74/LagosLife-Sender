export interface GistPost {
  id: string;
  userId: string;
  username: string;
  body: string;
  chip?: any;
  news?: boolean;
  at: number;
  likes: number;
  comments: number;
  regists?: number;
  liked?: boolean;
  mine?: boolean;
  registed?: boolean;
  bookmarked?: boolean;
  level?: number;
}

export interface GistComment {
  id: string;
  postId: string;
  userId: string;
  username: string;
  body: string;
  at: number;
  parentId?: string | null;
  replyTo?: string | null;
  likes?: number;
  mine?: boolean;
  liked?: boolean;
}

export interface AccountPersona {
  name: string;
  title: string;
  tone: string;
  writingStyle: string;
  bio: string;
  focusArea: string;
  sampleGreeting: string;
}

export interface AdvertisingAccount {
  id: string; // acc-1, acc-2, etc.
  slotNumber: number;
  username: string;
  displayName?: string;
  status: 'NOT_CONNECTED' | 'CONNECTING' | '2FA_REQUIRED' | 'CONNECTED' | 'FAILED';
  enabled: boolean;
  lastActiveAt?: string;
  lastPostAt?: string;
  lastReplyAt?: string;
  twoFaChallenge?: string;
  twoFaTo?: string;
  persona: AccountPersona;
  stats: {
    postsCount: number;
    repliesCount: number;
    likesGiven: number;
  };
}

export interface AdvertisingConfig {
  enabled: boolean;
  websiteUrl: string;
  minPostIntervalMinutes: number;
  maxPostIntervalMinutes: number;
  commentScanIntervalMinutes: number;
  autoReplyEnabled: boolean;
  crossAccountBoostEnabled: boolean;
  geminiApiKey?: string;
  openaiApiKey?: string;
  preferredAiProvider: 'gemini' | 'openai' | 'built-in';
}

export interface AdvertisingActivityLog {
  id: string;
  timestamp: string;
  accountId: string;
  accountUsername: string;
  action: 'POST' | 'COMMENT' | 'REPLY' | 'LIKE' | 'SCAN' | 'LOGIN' | '2FA' | 'SYSTEM';
  details: string;
  targetId?: string;
  status: 'SUCCESS' | 'FAILED' | 'INFO';
}
