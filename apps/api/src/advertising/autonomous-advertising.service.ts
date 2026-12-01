import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { GistClientService } from './gist-client.service';
import { AdvertisingAccountPoolService } from './advertising-account-pool.service';
import { PersonaGeneratorService } from './persona-generator.service';
import {
  AdvertisingActivityLog,
  AdvertisingConfig,
  GistPost,
} from './advertising.types';

@Injectable()
export class AutonomousAdvertisingService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(AutonomousAdvertisingService.name);

  private config: AdvertisingConfig = {
    enabled: false,
    websiteUrl: 'https://lagoslife-sender.pages.dev',
    minPostIntervalMinutes: 20,
    maxPostIntervalMinutes: 45,
    commentScanIntervalMinutes: 3,
    autoReplyEnabled: true,
    crossAccountBoostEnabled: true,
    preferredAiProvider: 'built-in',
  };

  private timer: NodeJS.Timeout | null = null;
  private isProcessingTick = false;
  private nextPostTimePerAccount: Map<string, number> = new Map();
  private lastCommentScanTime = 0;
  private answeredCommentIds: Set<string> = new Set();
  private trackedPostIds: Set<string> = new Set();
  private activityLogs: AdvertisingActivityLog[] = [];

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly gistClient: GistClientService,
    private readonly accountPool: AdvertisingAccountPoolService,
    private readonly personaGenerator: PersonaGeneratorService,
  ) {}

  onApplicationBootstrap() {
    this.loadState();
    // Start background heartbeat loop (runs every 30 seconds)
    this.timer = setInterval(() => this.runOrchestratorTick().catch((e) => this.logger.error(e)), 30000);
    this.addLog('SYSTEM', 'SYSTEM', 'Autonomous advertising orchestrator initialized.', 'SUCCESS');
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  private loadState() {
    try {
      const savedConfig = this.databaseService.getKV<AdvertisingConfig>('advertising_config');
      if (savedConfig) {
        this.config = { ...this.config, ...savedConfig };
        if (!this.config.websiteUrl || this.config.websiteUrl.includes('buylagoslifemoney.shop')) {
          this.config.websiteUrl = 'https://lagoslife-sender.pages.dev';
          this.databaseService.setKV('advertising_config', this.config);
        }
      }

      const savedAnswered = this.databaseService.getKV<string[]>('advertising_answered_comments');
      if (Array.isArray(savedAnswered)) {
        this.answeredCommentIds = new Set(savedAnswered);
      }

      const savedTracked = this.databaseService.getKV<string[]>('advertising_tracked_posts');
      if (Array.isArray(savedTracked)) {
        this.trackedPostIds = new Set(savedTracked);
      }

      const savedLogs = this.databaseService.getKV<AdvertisingActivityLog[]>('advertising_activity_logs');
      if (Array.isArray(savedLogs)) {
        this.activityLogs = savedLogs;
      }
    } catch (err: any) {
      this.logger.warn(`Could not load advertising state: ${err.message}`);
    }
  }

  private saveState() {
    try {
      this.databaseService.setKV('advertising_config', this.config);
      this.databaseService.setKV('advertising_answered_comments', Array.from(this.answeredCommentIds).slice(-1000));
      this.databaseService.setKV('advertising_tracked_posts', Array.from(this.trackedPostIds).slice(-200));
      this.databaseService.setKV('advertising_activity_logs', this.activityLogs.slice(0, 200));
    } catch (err: any) {
      this.logger.warn(`Could not save advertising state: ${err.message}`);
    }
  }

  public getConfig(): AdvertisingConfig {
    return this.config;
  }

  public updateConfig(updated: Partial<AdvertisingConfig>): AdvertisingConfig {
    this.config = { ...this.config, ...updated };
    this.saveState();
    this.addLog('SYSTEM', 'SYSTEM', `Advertising configuration updated. Enabled: ${this.config.enabled}`, 'INFO');
    return this.config;
  }

  public startAutomation() {
    this.config.enabled = true;
    this.saveState();
    this.addLog('SYSTEM', 'SYSTEM', 'Autonomous social advertising STARTED.', 'SUCCESS');
    // Schedule initial staggered post times for connected accounts
    this.scheduleNextPosts();
  }

  public pauseAutomation() {
    this.config.enabled = false;
    this.saveState();
    this.addLog('SYSTEM', 'SYSTEM', 'Autonomous social advertising PAUSED.', 'INFO');
  }

  public stopAutomation() {
    this.config.enabled = false;
    this.nextPostTimePerAccount.clear();
    this.saveState();
    this.addLog('SYSTEM', 'SYSTEM', 'Autonomous social advertising STOPPED.', 'INFO');
  }

  public getLogs(): AdvertisingActivityLog[] {
    return this.activityLogs;
  }

  public addLog(
    accountId: string,
    action: AdvertisingActivityLog['action'],
    details: string,
    status: AdvertisingActivityLog['status'] = 'INFO',
    targetId?: string,
  ) {
    const account = this.accountPool.getAccount(accountId);
    const entry: AdvertisingActivityLog = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      accountId,
      accountUsername: account?.username || accountId,
      action,
      details,
      targetId,
      status,
    };
    this.activityLogs.unshift(entry);
    if (this.activityLogs.length > 200) this.activityLogs.pop();
    this.saveState();
  }

  /**
   * Schedules randomized next post times for active accounts
   */
  private scheduleNextPosts() {
    const now = Date.now();
    const accounts = this.accountPool.getAccounts().filter((a) => a.enabled && a.status === 'CONNECTED');
    if (accounts.length === 0) return;

    accounts.forEach((acc, idx) => {
      if (!this.nextPostTimePerAccount.has(acc.id) || this.nextPostTimePerAccount.get(acc.id)! < now) {
        // Stagger first post by (idx * 5) minutes, then randomized interval
        const staggerMinutes = idx * 4 + 1;
        const randomMinutes =
          this.config.minPostIntervalMinutes +
          Math.random() * (this.config.maxPostIntervalMinutes - this.config.minPostIntervalMinutes);
        const scheduledTime = now + (staggerMinutes + randomMinutes) * 60 * 1000;
        this.nextPostTimePerAccount.set(acc.id, scheduledTime);
        this.logger.log(`Scheduled next ad for slot ${acc.id} (@${acc.username}) in ${Math.round((scheduledTime - now) / 60000)} mins.`);
      }
    });
  }

  /**
   * Main autonomous orchestrator tick
   */
  private async runOrchestratorTick() {
    if (!this.config.enabled || this.isProcessingTick) return;
    this.isProcessingTick = true;

    try {
      const now = Date.now();
      const connectedAccounts = this.accountPool.getAccounts().filter((a) => a.enabled && a.status === 'CONNECTED');
      if (connectedAccounts.length === 0) {
        this.isProcessingTick = false;
        return;
      }

      // 1. Check if any account is due to publish a promotional post
      for (const account of connectedAccounts) {
        const scheduled = this.nextPostTimePerAccount.get(account.id);
        if (scheduled && now >= scheduled) {
          await this.executePromotionalPost(account);
          // Reschedule next post
          const randomMinutes =
            this.config.minPostIntervalMinutes +
            Math.random() * (this.config.maxPostIntervalMinutes - this.config.minPostIntervalMinutes);
          this.nextPostTimePerAccount.set(account.id, now + randomMinutes * 60 * 1000);
        } else if (!scheduled) {
          const randomMinutes = 2 + Math.random() * 5;
          this.nextPostTimePerAccount.set(account.id, now + randomMinutes * 60 * 1000);
        }
      }

      // 2. Scan comments and Gist feed for inquiries (every few minutes)
      const scanIntervalMs = (this.config.commentScanIntervalMinutes || 3) * 60 * 1000;
      if (now - this.lastCommentScanTime > scanIntervalMs) {
        this.lastCommentScanTime = now;
        if (this.config.autoReplyEnabled) {
          await this.scanAndReplyToInquiries(connectedAccounts);
        }
      }
    } catch (err: any) {
      this.logger.error(`Error in advertising orchestrator tick: ${err.message}`);
    } finally {
      this.isProcessingTick = false;
    }
  }

  /**
   * Executes publishing a single promotional post on Gist
   */
  public async executePromotionalPost(account: any): Promise<GistPost | null> {
    const cookies = this.accountPool.getCookiesForAccount(account.id);
    if (!cookies || Object.keys(cookies).length === 0) return null;

    try {
      // 1. Generate text
      const postText = await this.personaGenerator.generateAdPost(
        account,
        this.config.websiteUrl,
        this.config.geminiApiKey || this.config.openaiApiKey,
        this.config.preferredAiProvider,
      );

      // 2. Post to Gist
      const res = await this.gistClient.createPost(cookies, postText);
      this.accountPool.recordAction(account.id, 'post');
      if (res.newCookies) this.accountPool.setCookiesForAccount(account.id, res.newCookies);

      const postId = res.post.id;
      this.trackedPostIds.add(postId);
      this.saveState();

      this.addLog(
        account.id,
        'POST',
        `Published ad on Gist: "${postText.slice(0, 80)}..."`,
        'SUCCESS',
        postId,
      );

      // 3. Optional: Cross-account boost (like from another account 30-90s later)
      if (this.config.crossAccountBoostEnabled) {
        this.scheduleCrossAccountBoost(account.id, postId);
      }

      return res.post;
    } catch (err: any) {
      this.addLog(account.id, 'POST', `Failed to publish ad: ${err.message}`, 'FAILED');
      return null;
    }
  }

  /**
   * Likes a newly created post from a sibling promotional account
   */
  private scheduleCrossAccountBoost(originalAccountId: string, postId: string) {
    setTimeout(async () => {
      const otherAccounts = this.accountPool
        .getAccounts()
        .filter((a) => a.id !== originalAccountId && a.enabled && a.status === 'CONNECTED');
      if (otherAccounts.length === 0) return;

      const randomBooster = otherAccounts[Math.floor(Math.random() * otherAccounts.length)];
      const boosterCookies = this.accountPool.getCookiesForAccount(randomBooster.id);

      try {
        const likeRes = await this.gistClient.likePost(boosterCookies, postId, true);
        if (likeRes.ok) {
          this.accountPool.recordAction(randomBooster.id, 'like');
          this.addLog(
            randomBooster.id,
            'LIKE',
            `Boosted promotional post ${postId} by @${this.accountPool.getAccount(originalAccountId)?.username}`,
            'SUCCESS',
            postId,
          );
        }
      } catch {
        // ignore
      }
    }, 45000 + Math.random() * 30000); // 45-75 seconds later
  }

  /**
   * Scans Gist feed and our tracked posts for player comments or questions
   */
  private async scanAndReplyToInquiries(connectedAccounts: any[]) {
    if (connectedAccounts.length === 0) return;
    const scanner = connectedAccounts[0];
    const cookies = this.accountPool.getCookiesForAccount(scanner.id);

    try {
      // 1. Scan our own tracked posts for new comments
      for (const postId of Array.from(this.trackedPostIds).slice(-10)) {
        const postData = await this.gistClient.getPostAndComments(cookies, postId);
        if (postData && Array.isArray(postData.comments)) {
          for (const c of postData.comments) {
            // Check if this comment is from an external player and not yet answered
            const isOurAccount = connectedAccounts.some((a) => a.username.toLowerCase() === c.username.toLowerCase());
            if (!isOurAccount && !this.answeredCommentIds.has(c.id)) {
              await this.replyToUserComment(connectedAccounts, postData.post, c);
            }
          }
        }
      }

      // 2. Scan latest Gist feed for general money questions
      const feedPosts = await this.gistClient.getFeed(cookies, 'latest');
      for (const p of feedPosts.slice(0, 15)) {
        const isOurPost = connectedAccounts.some((a) => a.username.toLowerCase() === p.username.toLowerCase());
        if (!isOurPost && !this.answeredCommentIds.has(p.id)) {
          const evalRes = this.personaGenerator.shouldReplyToContent(p.body);
          if (evalRes.shouldReply) {
            await this.replyToFeedPost(connectedAccounts, p);
          }
        }
      }
    } catch (err: any) {
      this.logger.debug(`Scan and reply iteration skipped: ${err.message}`);
    }
  }

  private async replyToUserComment(connectedAccounts: any[], post: any, comment: any) {
    this.answeredCommentIds.add(comment.id);
    this.saveState();

    // Select a responder account (rotate or choose Safety / Dispatcher)
    const responder =
      connectedAccounts.find((a) => a.slotNumber === 4 || a.slotNumber === 1) || connectedAccounts[0];
    const cookies = this.accountPool.getCookiesForAccount(responder.id);

    try {
      const replyText = await this.personaGenerator.generateReply(
        responder,
        post?.body || '',
        comment.body,
        comment.username,
        this.config.websiteUrl,
        this.config.geminiApiKey || this.config.openaiApiKey,
        this.config.preferredAiProvider,
      );

      // Submit nested reply using 'parent'
      const res = await this.gistClient.replyToComment(cookies, comment.postId || post.id, comment.id, replyText);
      this.accountPool.recordAction(responder.id, 'reply');
      if (res.newCookies) this.accountPool.setCookiesForAccount(responder.id, res.newCookies);

      this.addLog(
        responder.id,
        'REPLY',
        `Answered inquiry from @${comment.username} on post ${post.id}: "${replyText.slice(0, 60)}..."`,
        'SUCCESS',
        comment.id,
      );
    } catch (err: any) {
      this.addLog(responder.id, 'REPLY', `Failed to reply to @${comment.username}: ${err.message}`, 'FAILED');
    }
  }

  private async replyToFeedPost(connectedAccounts: any[], post: GistPost) {
    this.answeredCommentIds.add(post.id);
    this.saveState();

    // Choose street hustler or official dispatcher to reply
    const responder =
      connectedAccounts.find((a) => a.slotNumber === 3 || a.slotNumber === 1) || connectedAccounts[0];
    const cookies = this.accountPool.getCookiesForAccount(responder.id);

    try {
      const replyText = await this.personaGenerator.generateReply(
        responder,
        post.body,
        post.body,
        post.username,
        this.config.websiteUrl,
        this.config.geminiApiKey || this.config.openaiApiKey,
        this.config.preferredAiProvider,
      );

      // Submit top-level comment on their post
      const res = await this.gistClient.createComment(cookies, post.id, replyText);
      this.accountPool.recordAction(responder.id, 'reply');
      if (res.newCookies) this.accountPool.setCookiesForAccount(responder.id, res.newCookies);

      this.addLog(
        responder.id,
        'COMMENT',
        `Commented on @${post.username}'s post about currency: "${replyText.slice(0, 60)}..."`,
        'SUCCESS',
        post.id,
      );
    } catch (err: any) {
      this.addLog(responder.id, 'COMMENT', `Failed to comment on post ${post.id}: ${err.message}`, 'FAILED');
    }
  }

  /**
   * Manual test post triggered from Admin UI
   */
  async triggerManualPost(accountId: string) {
    const account = this.accountPool.getAccount(accountId);
    if (!account) throw new Error('Account slot not found');
    if (account.status !== 'CONNECTED') throw new Error('Account must be connected first');
    return this.executePromotionalPost(account);
  }
}
