import { Injectable, Logger, OnApplicationBootstrap, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { GistClientService } from './gist-client.service';
import { AdvertisingAccount, AccountPersona } from './advertising.types';

const DEFAULT_PERSONAS: AccountPersona[] = [
  {
    name: 'Official Currency Dispatcher',
    title: 'Senior Treasury Lead',
    tone: 'Professional, reliable, authoritative',
    writingStyle: 'Polite Nigerian English with formal finance delivery terms',
    bio: 'Official representative coordinating instant automated money dispatches on lagoslife-sender.pages.dev.',
    focusArea: 'Availability of funds, automated 70s batch dispatch, instant payment verification, and guaranteed delivery.',
    sampleGreeting: 'Good day Lagos! Our automated treasury pipeline is currently active and delivering in-game cash seamlessly.',
  },
  {
    name: 'High Roller VIP Concierge',
    title: 'Billionaire & Trillionaire Broker',
    tone: 'Exclusive, elite, confident, wealth-focused',
    writingStyle: 'Sharp, affluent, focuses on bulk savings, deals, and ladder rankings',
    bio: 'Dedicated to serving top-tier players climbing the Lagos Life net worth leaderboard.',
    focusArea: 'Custom Trillion packages, the ₦4,000 / 1T VIP discount rate, and climbing the in-game ladder facts.',
    sampleGreeting: 'Ready to take over Lekki Phase 1 and top the ladder? Trillion packages are moving fast at ₦4,000/1T right now.',
  },
  {
    name: 'Lagos Street Hustler',
    title: 'Mainland Money Guy',
    tone: 'Warm, relatable, authentic street energy',
    writingStyle: 'Lagos Pidgin / informal street slang (sharp sharp, no cap, e choke, fund account)',
    bio: 'The plug for all daily players wanting to skip the endless job grind and enjoy the good life.',
    focusArea: 'Starter packs, affordable 50B packages, instant top-ups, and step-by-step guidance for beginners.',
    sampleGreeting: 'My people how far! Why stress yourself grinding day and night when you fit fund your character sharp sharp on lagoslife-sender dot pages dot dev? No long story!',
  },
  {
    name: 'Safety & Verification Specialist',
    title: 'Customer Security & Support Agent',
    tone: 'Reassuring, calm, transparent, protective',
    writingStyle: 'Clear, informative, factual, customer-service oriented',
    bio: 'Ensuring every player knows the safety standards, genuine PIN verification, and active WhatsApp support.',
    focusArea: 'Legit in-game peer transfers, safety compliance, zero ban risks, and live WhatsApp customer help.',
    sampleGreeting: 'Security reminder for all buyers: every transfer is dispatched legitimately inside Lagos Life. Never share your game password. Order securely at lagoslife-sender dot pages dot dev.',
  },
  {
    name: 'Night Owl & Flash Deal Dispatcher',
    title: '24/7 Operations Desk',
    tone: 'Energetic, quick, prompt, nocturnally active',
    writingStyle: 'Modern, fast-paced, emoji-accented, highlighting 24/7 automated availability',
    bio: 'Ensures delivery requests are handled around the clock, even in the middle of the night.',
    focusArea: '24/7 uptime, automated bank confirmation, quick questions, and fast response times.',
    sampleGreeting: 'Late night gaming in Lagos? Our automated dispatch never sleeps. Fund your character anytime at lagoslife-sender dot pages dot dev!',
  },
];

@Injectable()
export class AdvertisingAccountPoolService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdvertisingAccountPoolService.name);
  private readonly baseUrl =
    process.env.LAGOS_LIFE_API_BASE_URL || 'https://lagoslife.eliysites.com';

  private accounts: AdvertisingAccount[] = [];
  private cookieJars: Map<string, Record<string, string>> = new Map();

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly gistClient: GistClientService,
  ) {
    this.initializeDefaultAccounts();
  }

  onApplicationBootstrap() {
    this.loadStateFromDatabase();
    this.checkHealthOfAllAccounts().catch(() => {});
  }

  private initializeDefaultAccounts() {
    this.accounts = [1, 2, 3, 4, 5].map((slot) => {
      const id = `adv-acc-${slot}`;
      return {
        id,
        slotNumber: slot,
        username: '',
        status: 'NOT_CONNECTED',
        enabled: true,
        persona: DEFAULT_PERSONAS[slot - 1],
        stats: {
          postsCount: 0,
          repliesCount: 0,
          likesGiven: 0,
        },
      };
    });
  }

  private loadStateFromDatabase() {
    try {
      const savedAccounts = this.databaseService.getKV<AdvertisingAccount[]>('advertising_accounts_state');
      if (savedAccounts && Array.isArray(savedAccounts) && savedAccounts.length === 5) {
        let migrated = false;
        this.accounts = savedAccounts.map((acc, idx) => {
          const persona = acc.persona || DEFAULT_PERSONAS[idx];
          if (persona.bio?.includes('buylagoslifemoney') || persona.sampleGreeting?.includes('buylagoslifemoney')) {
            persona.bio = persona.bio.replace(/buylagoslifemoney\.shop/gi, 'lagoslife-sender.pages.dev');
            persona.sampleGreeting = persona.sampleGreeting.replace(/buylagoslifemoney\.shop/gi, 'lagoslife-sender dot pages dot dev');
            migrated = true;
          }
          return {
            ...acc,
            persona,
            stats: acc.stats || { postsCount: 0, repliesCount: 0, likesGiven: 0 },
          };
        });
        if (migrated) {
          this.databaseService.setKV('advertising_accounts_state', this.accounts);
        }
      }

      // Load individual cookie jars
      for (const acc of this.accounts) {
        const cookies = this.databaseService.getKV<Record<string, string>>(`advertising_cookies_${acc.id}`);
        if (cookies && Object.keys(cookies).length > 0) {
          this.cookieJars.set(acc.id, cookies);
        }
      }
      this.logger.log(`Loaded 5 AI advertising accounts configuration.`);
    } catch (err: any) {
      this.logger.warn(`Could not load advertising accounts state: ${err.message}`);
    }
  }

  private saveStateToDatabase() {
    try {
      this.databaseService.setKV('advertising_accounts_state', this.accounts);
      for (const acc of this.accounts) {
        const cookies = this.cookieJars.get(acc.id);
        if (cookies) {
          this.databaseService.setKV(`advertising_cookies_${acc.id}`, cookies);
        }
      }
    } catch (err: any) {
      this.logger.warn(`Could not save advertising accounts state: ${err.message}`);
    }
  }

  public getAccounts(): AdvertisingAccount[] {
    return this.accounts;
  }

  public getAccount(id: string): AdvertisingAccount | undefined {
    return this.accounts.find((a) => a.id === id);
  }

  public getCookiesForAccount(id: string): Record<string, string> {
    return this.cookieJars.get(id) || {};
  }

  public setCookiesForAccount(id: string, cookies: Record<string, string>) {
    const existing = this.cookieJars.get(id) || {};
    const merged = { ...existing, ...cookies };
    this.cookieJars.set(id, merged);
    this.saveStateToDatabase();
  }

  /**
   * Login into Lagos Life account for a specific advertising slot
   */
  async loginAccount(
    id: string,
    body: { username: string; password?: string; action?: string; challenge?: string; code?: string },
  ) {
    const account = this.getAccount(id);
    if (!account) throw new BadRequestException(`Account slot ${id} not found`);

    const cleanUsername = (body.username || '').trim();
    if (!cleanUsername) throw new BadRequestException('Username is required');

    account.username = cleanUsername;
    account.status = 'CONNECTING';

    const currentCookies = this.getCookiesForAccount(id);

    try {
      const res = await fetch(`${this.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          origin: this.baseUrl,
          referer: `${this.baseUrl}/?source=pwa`,
          'user-agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36',
          accept: '*/*',
          'content-type': 'application/json',
          ...(currentCookies ? { cookie: Object.entries(currentCookies).map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
        },
        body: JSON.stringify(body),
      });

      // Collect returned cookies
      const updatedCookies: Record<string, string> = { ...currentCookies };
      const rawCookies: string[] =
        typeof (res.headers as any).getSetCookie === 'function'
          ? (res.headers as any).getSetCookie()
          : [res.headers.get('set-cookie') || ''];

      for (const raw of rawCookies) {
        if (!raw) continue;
        const pair = raw.split(';')[0].trim();
        if (pair.includes('=')) {
          const [k, ...vs] = pair.split('=');
          updatedCookies[k.trim()] = vs.join('=').trim();
        }
      }

      this.setCookiesForAccount(id, updatedCookies);
      const data = await res.json().catch(() => ({}));

      // Check for 2FA challenge
      if (res.status === 401 && data.code === 'two_factor') {
        account.status = '2FA_REQUIRED';
        account.twoFaChallenge = data.challenge;
        account.twoFaTo = data.to || 'your security contact';
        this.saveStateToDatabase();
        return {
          ok: false,
          twoFactorRequired: true,
          challenge: data.challenge,
          to: data.to,
          message: data.error || 'Verification code required',
        };
      }

      if (!res.ok) {
        account.status = 'FAILED';
        this.saveStateToDatabase();
        throw new BadRequestException(data.error || data.message || `Login failed (HTTP ${res.status})`);
      }

      // Verification passed
      account.status = 'CONNECTED';
      account.displayName = data?.user?.name || cleanUsername;
      account.twoFaChallenge = undefined;
      account.twoFaTo = undefined;
      account.lastActiveAt = new Date().toISOString();
      this.saveStateToDatabase();

      return {
        ok: true,
        username: account.username,
        displayName: account.displayName,
      };
    } catch (err: any) {
      if (account.status !== '2FA_REQUIRED') {
        account.status = 'FAILED';
      }
      this.saveStateToDatabase();
      throw err;
    }
  }

  /**
   * Verify 2FA challenge code for an account slot
   */
  async verify2Fa(id: string, code: string, password?: string) {
    const account = this.getAccount(id);
    if (!account) throw new BadRequestException(`Account ${id} not found`);
    if (!account.twoFaChallenge) throw new BadRequestException('No pending 2FA challenge for this account');

    return this.loginAccount(id, {
      username: account.username,
      password,
      action: 'login',
      challenge: account.twoFaChallenge,
      code: code.trim(),
    });
  }

  /**
   * Directly import browser cookies for an account (useful to preserve device trust)
   */
  async importCookies(
    id: string,
    body: { cookieHeader?: string; llDev?: string; llVid?: string; llSession?: string; llPass?: string },
  ) {
    const account = this.getAccount(id);
    if (!account) throw new BadRequestException(`Account ${id} not found`);

    const imported: Record<string, string> = {};
    if (body.cookieHeader) {
      const cleaned = body.cookieHeader.replace(/^cookie:\s*/i, '').trim();
      for (const part of cleaned.split(';')) {
        const idx = part.indexOf('=');
        if (idx > 0) {
          const k = part.slice(0, idx).trim();
          const v = part.slice(idx + 1).trim();
          if (k && v) imported[k] = v;
        }
      }
    }

    if (body.llDev) imported['ll_dev'] = body.llDev.trim();
    if (body.llVid) imported['ll_vid'] = body.llVid.trim();
    if (body.llSession) imported['ll_session'] = body.llSession.trim();
    if (body.llPass) imported['ll_pass'] = body.llPass.trim();

    if (Object.keys(imported).length === 0) {
      throw new BadRequestException('Provide at least one valid cookie');
    }

    this.setCookiesForAccount(id, imported);

    // Validate if the session is alive
    const sessionCheck = await this.gistClient.validateSession(this.getCookiesForAccount(id));
    if (sessionCheck.valid && sessionCheck.user) {
      account.status = 'CONNECTED';
      account.username = sessionCheck.user.username;
      account.displayName = sessionCheck.user.name || sessionCheck.user.username;
      account.lastActiveAt = new Date().toISOString();
    }

    this.saveStateToDatabase();
    return {
      ok: true,
      importedKeys: Object.keys(imported),
      isValidSession: sessionCheck.valid,
      username: account.username,
    };
  }

  /**
   * Toggle account automation on/off
   */
  toggleAccount(id: string, enabled: boolean) {
    const account = this.getAccount(id);
    if (!account) throw new BadRequestException(`Account ${id} not found`);
    account.enabled = enabled;
    this.saveStateToDatabase();
    return account;
  }

  /**
   * Update persona details for an account
   */
  updatePersona(id: string, persona: Partial<AccountPersona>) {
    const account = this.getAccount(id);
    if (!account) throw new BadRequestException(`Account ${id} not found`);
    account.persona = { ...account.persona, ...persona };
    this.saveStateToDatabase();
    return account;
  }

  /**
   * Disconnect an account and purge its cookies
   */
  disconnectAccount(id: string) {
    const account = this.getAccount(id);
    if (!account) throw new BadRequestException(`Account ${id} not found`);
    account.status = 'NOT_CONNECTED';
    account.username = '';
    account.displayName = undefined;
    account.twoFaChallenge = undefined;
    account.twoFaTo = undefined;
    this.cookieJars.delete(id);
    this.databaseService.deleteKV(`advertising_cookies_${id}`);
    this.saveStateToDatabase();
    return { ok: true, status: 'NOT_CONNECTED' };
  }

  /**
   * Increment stats for an account
   */
  recordAction(id: string, action: 'post' | 'reply' | 'like') {
    const account = this.getAccount(id);
    if (!account) return;
    if (action === 'post') {
      account.stats.postsCount++;
      account.lastPostAt = new Date().toISOString();
    } else if (action === 'reply') {
      account.stats.repliesCount++;
      account.lastReplyAt = new Date().toISOString();
    } else if (action === 'like') {
      account.stats.likesGiven++;
    }
    account.lastActiveAt = new Date().toISOString();
    this.saveStateToDatabase();
  }

  /**
   * Health-check sessions across all 5 accounts using GET /api/auth/me
   */
  async checkHealthOfAllAccounts() {
    for (const acc of this.accounts) {
      if (acc.status === 'CONNECTED') {
        const cookies = this.getCookiesForAccount(acc.id);
        const check = await this.gistClient.validateSession(cookies);
        if (!check.valid) {
          this.logger.warn(`Session for account slot ${acc.id} (@${acc.username}) has expired.`);
          acc.status = 'FAILED';
        } else {
          acc.lastActiveAt = new Date().toISOString();
        }
      }
    }
    this.saveStateToDatabase();
  }
}
