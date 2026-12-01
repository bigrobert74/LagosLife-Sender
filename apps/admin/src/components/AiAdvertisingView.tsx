import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Play,
  Pause,
  Square,
  RefreshCw,
  Send,
  MessageCircle,
  ThumbsUp,
  CheckCircle2,
  AlertTriangle,
  Shield,
  Key,
  Lock,
  Eye,
  EyeOff,
  User,
  Users,
  Settings,
  Activity,
  Layers,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Bot,
  Zap,
  Clock,
  LogOut,
  Edit3,
} from 'lucide-react';

export const AiAdvertisingView: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'accounts' | 'config' | 'logs' | 'feed'>('accounts');
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Forms state per account slot
  const [loginForm, setLoginForm] = useState<Record<string, { username: string; password: string }>>({});
  const [showPassword, setShowPassword] = useState<Record<string, boolean>>({});
  const [twoFaCodes, setTwoFaCodes] = useState<Record<string, string>>({});
  const [cookieInputs, setCookieInputs] = useState<Record<string, { cookieHeader: string; llDev: string; llVid: string }>>({});
  const [showCookieDrawer, setShowCookieDrawer] = useState<Record<string, boolean>>({});
  const [editingPersona, setEditingPersona] = useState<Record<string, any>>({});
  const [isActionLoading, setIsActionLoading] = useState<Record<string, boolean>>({});

  // Config state
  const [configForm, setConfigForm] = useState<any>({});
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  // Live feed preview state
  const [liveFeed, setLiveFeed] = useState<any[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(false);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 5000);
  };

  const fetchStatus = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/v1/admin/advertising/status');
      const json = await res.json();
      if (json?.success) {
        setData(json.data);
        if (!configForm.websiteUrl && json.data.config) {
          setConfigForm(json.data.config);
        }
      }
    } catch (err: any) {
      console.warn('Could not fetch advertising status:', err.message);
    }
  };

  useEffect(() => {
    fetchStatus();
    const timer = setInterval(fetchStatus, 10000);
    return () => clearInterval(timer);
  }, []);

  const handleStart = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/v1/admin/advertising/start', { method: 'POST' });
      const json = await res.json();
      if (json?.success) {
        showToast('Autonomous AI advertising started across connected accounts!', 'success');
        fetchStatus();
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handlePause = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/v1/admin/advertising/pause', { method: 'POST' });
      const json = await res.json();
      if (json?.success) {
        showToast('Autonomous advertising paused.', 'info');
        fetchStatus();
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleStop = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/v1/admin/advertising/stop', { method: 'POST' });
      const json = await res.json();
      if (json?.success) {
        showToast('Autonomous advertising stopped and schedules cleared.', 'info');
        fetchStatus();
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleLogin = async (accId: string, e: React.FormEvent) => {
    e.preventDefault();
    const creds = loginForm[accId];
    if (!creds?.username || !creds?.password) {
      showToast('Enter username and password', 'error');
      return;
    }

    setIsActionLoading((prev) => ({ ...prev, [accId]: true }));
    try {
      const res = await fetch(`http://localhost:3000/api/v1/admin/advertising/accounts/${accId}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: creds.username.trim(), password: creds.password.trim() }),
      });
      const json = await res.json();
      if (json?.success) {
        if (json.data?.twoFactorRequired) {
          showToast(`2FA code required for @${creds.username}. Check ${json.data.to}`, 'info');
        } else {
          showToast(`Successfully linked @${json.data.username}!`, 'success');
          setLoginForm((prev) => ({ ...prev, [accId]: { username: '', password: '' } }));
        }
        fetchStatus();
      } else {
        showToast(json?.message || 'Login failed', 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setIsActionLoading((prev) => ({ ...prev, [accId]: false }));
    }
  };

  const handleVerify2Fa = async (accId: string) => {
    const code = twoFaCodes[accId];
    if (!code || code.length < 4) {
      showToast('Enter the verification code', 'error');
      return;
    }

    setIsActionLoading((prev) => ({ ...prev, [accId]: true }));
    try {
      const res = await fetch(`http://localhost:3000/api/v1/admin/advertising/accounts/${accId}/verify-2fa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), password: loginForm[accId]?.password }),
      });
      const json = await res.json();
      if (json?.success && json.data?.ok) {
        showToast('2FA verified! Character connected successfully.', 'success');
        setTwoFaCodes((prev) => ({ ...prev, [accId]: '' }));
        fetchStatus();
      } else {
        showToast(json?.message || 'Invalid 2FA code', 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setIsActionLoading((prev) => ({ ...prev, [accId]: false }));
    }
  };

  const handleImportCookies = async (accId: string, e: React.FormEvent) => {
    e.preventDefault();
    const input = cookieInputs[accId] || { cookieHeader: '', llDev: '', llVid: '' };
    if (!input.cookieHeader.trim() && !input.llDev.trim() && !input.llVid.trim()) {
      showToast('Paste Cookie string or enter ll_dev / ll_vid', 'error');
      return;
    }

    setIsActionLoading((prev) => ({ ...prev, [accId]: true }));
    try {
      const res = await fetch(`http://localhost:3000/api/v1/admin/advertising/accounts/${accId}/import-cookies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cookieHeader: input.cookieHeader.trim() || undefined,
          llDev: input.llDev.trim() || undefined,
          llVid: input.llVid.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (json?.success && json.data?.ok) {
        showToast(`Cookies saved! Account linked: @${json.data.username || 'active'}`, 'success');
        setShowCookieDrawer((prev) => ({ ...prev, [accId]: false }));
        fetchStatus();
      } else {
        showToast(json?.message || 'Failed to import cookies', 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setIsActionLoading((prev) => ({ ...prev, [accId]: false }));
    }
  };

  const handleToggleAccount = async (accId: string, currentEnabled: boolean) => {
    try {
      await fetch(`http://localhost:3000/api/v1/admin/advertising/accounts/${accId}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !currentEnabled }),
      });
      fetchStatus();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleTestPost = async (accId: string) => {
    setIsActionLoading((prev) => ({ ...prev, [accId]: true }));
    try {
      const res = await fetch(`http://localhost:3000/api/v1/admin/advertising/accounts/${accId}/test-post`, {
        method: 'POST',
      });
      const json = await res.json();
      if (json?.success && json.data) {
        showToast(`Test ad published on Gist! Post ID: ${json.data.id}`, 'success');
        fetchStatus();
      } else {
        showToast(json?.message || 'Failed to trigger test post', 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setIsActionLoading((prev) => ({ ...prev, [accId]: false }));
    }
  };

  const handleDisconnect = async (accId: string) => {
    if (!window.confirm('Disconnect this advertising account slot?')) return;
    try {
      await fetch(`http://localhost:3000/api/v1/admin/advertising/accounts/${accId}/disconnect`, {
        method: 'DELETE',
      });
      showToast('Account slot disconnected', 'info');
      fetchStatus();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConfig(true);
    try {
      const res = await fetch('http://localhost:3000/api/v1/admin/advertising/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(configForm),
      });
      const json = await res.json();
      if (json?.success) {
        showToast('Advertising configuration updated successfully', 'success');
        fetchStatus();
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleFetchFeed = async () => {
    setIsLoadingFeed(true);
    try {
      const res = await fetch('http://localhost:3000/api/v1/admin/advertising/feed');
      const json = await res.json();
      if (json?.success && Array.isArray(json.data?.posts)) {
        setLiveFeed(json.data.posts);
      } else {
        showToast(json?.message || 'Could not fetch feed preview', 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setIsLoadingFeed(false);
    }
  };

  const accounts = data?.accounts || [];
  const config = data?.config || {};
  const summary = data?.summary || {};
  const isRunning = config?.enabled;

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`p-4 rounded-2xl flex items-center space-x-3 text-xs font-semibold animate-fadeIn border ${
            toast.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : toast.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              : 'bg-primary/10 border-primary/30 text-primary'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header Banner & Master Automation Switch */}
      <div className="bg-surface p-6 rounded-3xl border border-surface-border relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="absolute top-0 left-0 w-1.5 h-full bg-primary" />
        <div>
          <div className="flex items-center space-x-3">
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center space-x-2.5">
              <Bot className="w-6 h-6 text-primary" />
              <span>AI Social Promoters (Gist Ads)</span>
            </h1>
            <span
              className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider flex items-center space-x-1.5 border ${
                isRunning
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span>{isRunning ? 'AUTONOMOUS ACTIVE' : 'PAUSED'}</span>
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1.5 max-w-2xl">
            Autonomous multi-account advertising engine on Lagos Life Gist feed. 5 independent AI personas publish promotional copy, answer customer pricing questions, and guide players to <strong className="text-primary font-mono">{config.websiteUrl || 'lagoslife-sender.pages.dev'}</strong>.
          </p>
        </div>

        {/* Master Control Buttons */}
        <div className="flex items-center space-x-2.5 shrink-0">
          {!isRunning ? (
            <button
              onClick={handleStart}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs uppercase font-mono tracking-wider flex items-center space-x-2 transition shadow-lg shadow-emerald-500/20"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>START AUTOMATION</span>
            </button>
          ) : (
            <button
              onClick={handlePause}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs uppercase font-mono tracking-wider flex items-center space-x-2 transition shadow-lg shadow-amber-500/20"
            >
              <Pause className="w-4 h-4 fill-current" />
              <span>PAUSE</span>
            </button>
          )}

          <button
            onClick={handleStop}
            className="px-4 py-2.5 rounded-xl border border-rose-500/30 bg-surface-card hover:bg-rose-500/10 text-rose-400 font-extrabold text-xs uppercase font-mono tracking-wider flex items-center space-x-1.5 transition"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>STOP</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-surface border border-surface-border">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Connected Promoters</div>
          <div className="text-xl font-black text-white mt-1 font-mono">
            {summary.connectedAccounts || 0} <span className="text-xs text-slate-500 font-normal">/ 5 Accounts</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-surface-border">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Gist Ads Published</div>
          <div className="text-xl font-black text-primary mt-1 font-mono">
            {summary.totalPosts || 0}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-surface-border">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Questions Answered</div>
          <div className="text-xl font-black text-emerald-400 mt-1 font-mono">
            {summary.totalReplies || 0}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-surface-border">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Likes & Boosts</div>
          <div className="text-xl font-black text-accent-blue mt-1 font-mono">
            {summary.totalLikes || 0}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-surface-border space-x-4 text-xs font-mono">
        <button
          onClick={() => setActiveTab('accounts')}
          className={`pb-3 border-b-2 font-bold transition flex items-center space-x-2 ${
            activeTab === 'accounts'
              ? 'border-primary text-primary'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>5 PROMOTIONAL ACCOUNTS</span>
        </button>

        <button
          onClick={() => setActiveTab('config')}
          className={`pb-3 border-b-2 font-bold transition flex items-center space-x-2 ${
            activeTab === 'config'
              ? 'border-primary text-primary'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>AI SETTINGS & PRICING</span>
        </button>

        <button
          onClick={() => setActiveTab('logs')}
          className={`pb-3 border-b-2 font-bold transition flex items-center space-x-2 ${
            activeTab === 'logs'
              ? 'border-primary text-primary'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>ACTIVITY AUDIT LOG</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('feed');
            if (liveFeed.length === 0) handleFetchFeed();
          }}
          className={`pb-3 border-b-2 font-bold transition flex items-center space-x-2 ${
            activeTab === 'feed'
              ? 'border-primary text-primary'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <ExternalLink className="w-4 h-4" />
          <span>LIVE GIST FEED PREVIEW</span>
        </button>
      </div>

      {/* TAB 1: 5 PROMOTIONAL ACCOUNTS HUB */}
      {activeTab === 'accounts' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {accounts.map((acc: any) => {
              const isConnected = acc.status === 'CONNECTED';
              const is2Fa = acc.status === '2FA_REQUIRED';
              const isBusy = isActionLoading[acc.id];

              return (
                <div
                  key={acc.id}
                  className={`p-5 rounded-3xl border transition flex flex-col justify-between ${
                    isConnected
                      ? 'bg-surface border-emerald-500/30'
                      : is2Fa
                      ? 'bg-surface border-amber-500/40'
                      : 'bg-surface border-surface-border'
                  }`}
                >
                  {/* Top info */}
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-surface-border">
                      <div className="flex items-center space-x-2">
                        <span className="w-6 h-6 rounded-lg bg-surface-card border border-surface-border flex items-center justify-center font-mono text-[10px] font-black text-primary">
                          #{acc.slotNumber}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-white leading-tight">
                            {acc.persona?.name || `Slot #${acc.slotNumber}`}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {acc.persona?.title}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider border ${
                          isConnected
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            : is2Fa
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                            : 'bg-slate-700/30 text-slate-400 border-slate-700'
                        }`}
                      >
                        {acc.status}
                      </span>
                    </div>

                    {/* Persona Brief */}
                    <div className="mt-3 p-2.5 rounded-xl bg-background border border-surface-border text-[11px] text-slate-300">
                      <div className="text-[9px] font-mono text-primary uppercase font-bold mb-0.5">Focus & Angle</div>
                      <p className="line-clamp-2 leading-relaxed text-slate-400 text-[10px]">
                        {acc.persona?.focusArea}
                      </p>
                    </div>

                    {/* Character Identity & Stats (if connected) */}
                    {isConnected ? (
                      <div className="mt-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="text-slate-400">Character:</span>
                          <span className="text-white font-bold">@{acc.username}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-surface-border text-center font-mono text-[10px]">
                          <div className="p-1 rounded bg-surface-card">
                            <span className="text-slate-400 block">Ads</span>
                            <span className="text-primary font-bold">{acc.stats?.postsCount || 0}</span>
                          </div>
                          <div className="p-1 rounded bg-surface-card">
                            <span className="text-slate-400 block">Replies</span>
                            <span className="text-emerald-400 font-bold">{acc.stats?.repliesCount || 0}</span>
                          </div>
                          <div className="p-1 rounded bg-surface-card">
                            <span className="text-slate-400 block">Likes</span>
                            <span className="text-accent-blue font-bold">{acc.stats?.likesGiven || 0}</span>
                          </div>
                        </div>
                      </div>
                    ) : is2Fa ? (
                      /* 2FA Challenge Box */
                      <div className="mt-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                        <div className="text-[10px] font-mono text-amber-300 font-bold">
                          Enter 6-Digit Email Code
                        </div>
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="e.g. 123456"
                          value={twoFaCodes[acc.id] || ''}
                          onChange={(e) => setTwoFaCodes({ ...twoFaCodes, [acc.id]: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl bg-background border border-surface-border text-center text-sm font-mono tracking-widest text-white focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleVerify2Fa(acc.id)}
                          className="w-full py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-[10px] uppercase font-mono transition"
                        >
                          {isBusy ? 'Verifying...' : 'Submit 2FA Code'}
                        </button>
                      </div>
                    ) : (
                      /* Login Form */
                      <form onSubmit={(e) => handleLogin(acc.id, e)} className="mt-3 space-y-2 text-xs">
                        <div>
                          <input
                            type="text"
                            required
                            placeholder="Character Username"
                            value={loginForm[acc.id]?.username || ''}
                            onChange={(e) =>
                              setLoginForm({
                                ...loginForm,
                                [acc.id]: {
                                  username: e.target.value,
                                  password: loginForm[acc.id]?.password || '',
                                },
                              })
                            }
                            className="w-full px-3 py-1.5 rounded-xl bg-background border border-surface-border text-white text-xs font-mono focus:border-primary focus:outline-none"
                          />
                        </div>

                        <div className="relative">
                          <input
                            type={showPassword[acc.id] ? 'text' : 'password'}
                            required
                            placeholder="Lagos Life Password"
                            value={loginForm[acc.id]?.password || ''}
                            onChange={(e) =>
                              setLoginForm({
                                ...loginForm,
                                [acc.id]: {
                                  username: loginForm[acc.id]?.username || '',
                                  password: e.target.value,
                                },
                              })
                            }
                            className="w-full px-3 py-1.5 rounded-xl bg-background border border-surface-border text-white text-xs font-mono pr-8 focus:border-primary focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword({ ...showPassword, [acc.id]: !showPassword[acc.id] })}
                            className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-500 hover:text-white"
                          >
                            {showPassword[acc.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={isBusy}
                          className="w-full py-2 rounded-xl bg-primary hover:bg-primary-hover text-black font-extrabold text-[10px] uppercase font-mono tracking-wider transition disabled:opacity-50"
                        >
                          {isBusy ? 'Connecting...' : 'Connect Character'}
                        </button>

                        {/* Cookie drawer toggle */}
                        <div className="pt-1 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setShowCookieDrawer({ ...showCookieDrawer, [acc.id]: !showCookieDrawer[acc.id] })
                            }
                            className="text-[10px] text-slate-400 hover:text-slate-200 underline font-mono"
                          >
                            {showCookieDrawer[acc.id] ? 'Hide Cookie Import' : 'Or Paste Browser Cookies (Trusted Device)'}
                          </button>
                        </div>

                        {showCookieDrawer[acc.id] && (
                          <div className="p-2.5 rounded-xl bg-background border border-surface-border space-y-2 mt-2">
                            <input
                              type="text"
                              placeholder="Full Cookie String or ll_dev"
                              value={cookieInputs[acc.id]?.cookieHeader || ''}
                              onChange={(e) =>
                                setCookieInputs({
                                  ...cookieInputs,
                                  [acc.id]: {
                                    cookieHeader: e.target.value,
                                    llDev: cookieInputs[acc.id]?.llDev || '',
                                    llVid: cookieInputs[acc.id]?.llVid || '',
                                  },
                                })
                              }
                              className="w-full px-2.5 py-1 rounded bg-surface border border-surface-border text-[10px] text-white font-mono focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={(e) => handleImportCookies(acc.id, e)}
                              className="w-full py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-[9px] uppercase font-mono"
                            >
                              Save Cookies
                            </button>
                          </div>
                        )}
                      </form>
                    )}
                  </div>

                  {/* Bottom Action Footer */}
                  {isConnected && (
                    <div className="mt-4 pt-3 border-t border-surface-border flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => handleToggleAccount(acc.id, acc.enabled)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold transition ${
                            acc.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-400'
                          }`}
                        >
                          {acc.enabled ? 'ACTIVE' : 'MUTED'}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTestPost(acc.id)}
                          className="px-2.5 py-1 rounded-lg border border-surface-border bg-surface-card hover:border-primary/50 text-[10px] font-mono text-slate-200 flex items-center space-x-1"
                          title="Post an immediate test ad to Gist"
                        >
                          <Send className="w-3 h-3 text-primary" />
                          <span>Test Ad</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDisconnect(acc.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 transition"
                        title="Disconnect character"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: AI SETTINGS & PRICING CONFIG */}
      {activeTab === 'config' && (
        <form onSubmit={handleSaveConfig} className="bg-surface p-6 sm:p-8 rounded-3xl border border-surface-border space-y-6">
          <div className="border-b border-surface-border pb-4">
            <h2 className="text-lg font-black text-white flex items-center space-x-2">
              <Settings className="w-5 h-5 text-primary" />
              <span>AI Engine & Advertising Automation Configuration</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Configure copy generation models, target website URLs, and natural human-like posting cadences.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-mono font-bold uppercase text-slate-300 mb-1.5">
                Target Promotional Website URL
              </label>
              <input
                type="text"
                required
                value={configForm.websiteUrl || ''}
                onChange={(e) => setConfigForm({ ...configForm, websiteUrl: e.target.value })}
                placeholder="https://lagoslife-sender.pages.dev"
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-surface-border text-white text-xs font-mono focus:border-primary focus:outline-none"
              />
              <p className="text-[10px] text-slate-500 font-mono mt-1">
                Embedded directly into AI prompts as the official buying destination (auto-masked to &quot;lagoslife-sender dot pages dot dev&quot; on Gist to bypass the in-game link filter).
              </p>
            </div>

            <div>
              <label className="block text-xs font-mono font-bold uppercase text-slate-300 mb-1.5">
                AI Generation Provider
              </label>
              <select
                value={configForm.preferredAiProvider || 'built-in'}
                onChange={(e) => setConfigForm({ ...configForm, preferredAiProvider: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-surface-border text-white text-xs font-mono focus:border-primary focus:outline-none"
              >
                <option value="built-in">Built-In Algorithmic Variations (No API Key Required)</option>
                <option value="gemini">Google Gemini 1.5 Flash (Fast, High Quality)</option>
                <option value="openai">OpenAI GPT-4o-mini (Smart & Dynamic)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono font-bold uppercase text-slate-300 mb-1.5">
                Google Gemini API Key (Optional)
              </label>
              <input
                type="password"
                value={configForm.geminiApiKey || ''}
                onChange={(e) => setConfigForm({ ...configForm, geminiApiKey: e.target.value })}
                placeholder="AIzaSy..."
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-surface-border text-white text-xs font-mono focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-mono font-bold uppercase text-slate-300 mb-1.5">
                OpenAI API Key (Optional)
              </label>
              <input
                type="password"
                value={configForm.openaiApiKey || ''}
                onChange={(e) => setConfigForm({ ...configForm, openaiApiKey: e.target.value })}
                placeholder="sk-proj-..."
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-surface-border text-white text-xs font-mono focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 border-t border-surface-border">
            <div>
              <label className="block text-xs font-mono font-bold uppercase text-slate-300 mb-1.5">
                Min Post Interval (Minutes)
              </label>
              <input
                type="number"
                min={5}
                max={120}
                value={configForm.minPostIntervalMinutes || 20}
                onChange={(e) => setConfigForm({ ...configForm, minPostIntervalMinutes: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-surface-border text-white text-xs font-mono focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-mono font-bold uppercase text-slate-300 mb-1.5">
                Max Post Interval (Minutes)
              </label>
              <input
                type="number"
                min={10}
                max={240}
                value={configForm.maxPostIntervalMinutes || 45}
                onChange={(e) => setConfigForm({ ...configForm, maxPostIntervalMinutes: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-surface-border text-white text-xs font-mono focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-mono font-bold uppercase text-slate-300 mb-1.5">
                Comment Scan Cadence (Minutes)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={configForm.commentScanIntervalMinutes || 3}
                onChange={(e) => setConfigForm({ ...configForm, commentScanIntervalMinutes: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-surface-border text-white text-xs font-mono focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-surface-border">
            <div className="flex items-center space-x-6 text-xs font-mono">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={configForm.autoReplyEnabled ?? true}
                  onChange={(e) => setConfigForm({ ...configForm, autoReplyEnabled: e.target.checked })}
                  className="rounded text-primary focus:ring-0"
                />
                <span className="text-slate-300">Auto-reply to customer questions</span>
              </label>

              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={configForm.crossAccountBoostEnabled ?? true}
                  onChange={(e) => setConfigForm({ ...configForm, crossAccountBoostEnabled: e.target.checked })}
                  className="rounded text-primary focus:ring-0"
                />
                <span className="text-slate-300">Cross-account post boosting (likes)</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isSavingConfig}
              className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-black font-extrabold text-xs uppercase font-mono tracking-wider transition shadow-lg shadow-primary/20 disabled:opacity-50"
            >
              {isSavingConfig ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: ACTIVITY AUDIT LOG */}
      {activeTab === 'logs' && (
        <div className="bg-surface p-6 rounded-3xl border border-surface-border space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-surface-border">
            <h3 className="text-sm font-bold text-white uppercase font-mono flex items-center space-x-2">
              <Activity className="w-4 h-4 text-primary" />
              <span>Real-Time Advertising & Customer Support Stream</span>
            </h3>
            <button
              onClick={fetchStatus}
              className="p-1.5 rounded-lg border border-surface-border hover:border-primary text-slate-400 hover:text-white"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-surface-border max-h-[500px] overflow-y-auto font-mono text-xs">
            {(!data?.recentLogs || data.recentLogs.length === 0) ? (
              <div className="text-center py-10 text-slate-500">No advertising events recorded yet.</div>
            ) : (
              data.recentLogs.map((log: any) => (
                <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-start space-x-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                        log.action === 'POST'
                          ? 'bg-primary/10 text-primary border border-primary/30'
                          : log.action === 'REPLY'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : log.action === 'LIKE'
                          ? 'bg-accent-blue/10 text-accent-blue border border-accent-blue/30'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {log.action}
                    </span>
                    <div>
                      <span className="text-slate-400 font-bold mr-2">@{log.accountUsername}:</span>
                      <span className="text-slate-200">{log.details}</span>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: LIVE GIST FEED PREVIEW */}
      {activeTab === 'feed' && (
        <div className="bg-surface p-6 rounded-3xl border border-surface-border space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-surface-border">
            <div>
              <h3 className="text-sm font-bold text-white uppercase font-mono">
                Live Lagos Life Gist Feed
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                View current posts on the in-game Gist feed pulled directly from Lagos Life API.
              </p>
            </div>
            <button
              onClick={handleFetchFeed}
              disabled={isLoadingFeed}
              className="px-3 py-1.5 rounded-xl border border-surface-border bg-surface-card hover:border-primary/50 text-xs font-mono text-slate-200 flex items-center space-x-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-primary ${isLoadingFeed ? 'animate-spin' : ''}`} />
              <span>Refresh Feed</span>
            </button>
          </div>

          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {liveFeed.length === 0 ? (
              <div className="text-center py-12 text-slate-500 font-mono text-xs">
                {isLoadingFeed ? 'Loading in-game feed from Lagos Life...' : 'No posts loaded. Make sure at least one account is connected.'}
              </div>
            ) : (
              liveFeed.map((post: any) => (
                <div key={post.id} className="p-4 rounded-2xl bg-background border border-surface-border space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-white font-mono">@{post.username}</span>
                      {post.mine && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] bg-primary/10 text-primary border border-primary/30 font-mono">
                          OUR AD
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">
                      {new Date(post.at).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed font-sans">{post.body}</p>
                  <div className="flex items-center space-x-4 text-[10px] font-mono text-slate-400 pt-1 border-t border-surface-border/50">
                    <span className="flex items-center space-x-1">
                      <ThumbsUp className="w-3 h-3 text-slate-500" />
                      <span>{post.likes}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <MessageCircle className="w-3 h-3 text-slate-500" />
                      <span>{post.comments} comments</span>
                    </span>
                    <span>ID: {post.id}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
