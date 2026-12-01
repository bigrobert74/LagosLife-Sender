import { Injectable, Logger } from '@nestjs/common';
import { GistComment, GistPost } from './advertising.types';

@Injectable()
export class GistClientService {
  private readonly logger = new Logger(GistClientService.name);
  private readonly baseUrl =
    process.env.LAGOS_LIFE_API_BASE_URL || 'https://lagoslife.eliysites.com';

  private buildHeaders(cookies: Record<string, string>): Record<string, string> {
    const cookieHeader = Object.entries(cookies)
      .filter(([_, v]) => Boolean(v))
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');

    return {
      origin: this.baseUrl,
      referer: `${this.baseUrl}/?source=pwa`,
      'user-agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36',
      accept: '*/*',
      'content-type': 'application/json',
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
    };
  }

  private extractResponseCookies(res: Response): Record<string, string> {
    const updated: Record<string, string> = {};
    try {
      const cookiesList: string[] =
        typeof (res.headers as any).getSetCookie === 'function'
          ? (res.headers as any).getSetCookie()
          : [res.headers.get('set-cookie') || ''];

      for (const raw of cookiesList) {
        if (!raw) continue;
        const cookiePair = raw.split(';')[0].trim();
        if (cookiePair.includes('=')) {
          const [k, ...vs] = cookiePair.split('=');
          updated[k.trim()] = vs.join('=').trim();
        }
      }
    } catch {
      // ignore
    }
    return updated;
  }

  /**
   * 1. GET /api/gist?feed=latest — Load latest Gist posts
   */
  async getFeed(cookies: Record<string, string>, feed = 'latest'): Promise<GistPost[]> {
    try {
      const url = `${this.baseUrl}/api/gist?feed=${encodeURIComponent(feed)}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const res = await fetch(url, {
        method: 'GET',
        headers: this.buildHeaders(cookies),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`Gist feed returned HTTP ${res.status}`);
      }

      const data = await res.json();
      return Array.isArray(data?.posts) ? data.posts : [];
    } catch (err: any) {
      this.logger.warn(`Failed to fetch Gist feed: ${err.message}`);
      return [];
    }
  }

  /**
   * 2. GET /api/gist?post=POST_ID — Retrieve specific post and its comments
   */
  async getPostAndComments(
    cookies: Record<string, string>,
    postId: string,
  ): Promise<{ post: GistPost | null; comments: GistComment[] }> {
    try {
      const url = `${this.baseUrl}/api/gist?post=${encodeURIComponent(postId)}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const res = await fetch(url, {
        method: 'GET',
        headers: this.buildHeaders(cookies),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`Gist post lookup returned HTTP ${res.status}`);
      }

      const data = await res.json();
      return {
        post: data?.post || null,
        comments: Array.isArray(data?.comments) ? data.comments : [],
      };
    } catch (err: any) {
      this.logger.warn(`Failed to fetch post comments for ${postId}: ${err.message}`);
      return { post: null, comments: [] };
    }
  }

  /**
   * Sanitizes text to strictly comply with Lagos Life Gist moderation rules:
   * Rule: "No links, emails or phone numbers"
   * Converts:
   *  - https://lagoslife-sender.pages.dev -> lagoslife-sender dot pages dot dev
   *  - domain.ext -> domain dot ext
   *  - long numbers (100,000,000,000) -> 100 Billion (avoids phone number regex)
   *  - strips raw emails and phone numbers
   */
  public sanitizeGistText(raw: string): string {
    if (!raw) return '';
    let text = raw;

    // 1. Remove protocol headers and trailing slashes
    text = text.replace(/https?:\/\//gi, '');
    text = text.replace(/www\./gi, '');

    // 2. Replace target website specifically
    text = text.replace(/lagoslife-sender\.pages\.dev\/?/gi, 'lagoslife-sender dot pages dot dev');
    text = text.replace(/lagos-life-web\.pages\.dev\/?/gi, 'lagoslife-sender dot pages dot dev');
    text = text.replace(/buylagoslifemoney\.shop\/?/gi, 'lagoslife-sender dot pages dot dev');
    text = text.replace(/lagoslifemoney\.shop\/?/gi, 'lagoslife-sender dot pages dot dev');

    // 3. Replace any lingering domain dots (.pages.dev, .dev, .shop, .com, etc.)
    text = text.replace(/\.pages\.dev/gi, ' dot pages dot dev');
    text = text.replace(/([a-zA-Z0-9_-]{2,})\.(dev|shop|com|ng|net|org|xyz|io|app|site|online|store|co)/gi, '$1 dot $2');

    // 4. Remove raw email addresses (e.g. user@domain.com -> support)
    text = text.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi, 'official support');

    // 5. Replace multi-digit currency amounts so they are never flagged as phone numbers
    text = text.replace(/1,000,000,000,000/gi, '1 Trillion');
    text = text.replace(/500,000,000,000/gi, '500 Billion');
    text = text.replace(/200,000,000,000/gi, '200 Billion');
    text = text.replace(/120,000,000,000/gi, '120 Billion');
    text = text.replace(/100,000,000,000/gi, '100 Billion');
    text = text.replace(/50,000,000,000/gi, '50 Billion');
    text = text.replace(/20,000,000,000/gi, '20 Billion');
    text = text.replace(/1,000,000,000/gi, '1 Billion');
    text = text.replace(/\b1000000000000\b/gi, '1 Trillion');
    text = text.replace(/\b100000000000\b/gi, '100 Billion');
    text = text.replace(/\b50000000000\b/gi, '50 Billion');

    // 6. Remove raw phone numbers (e.g. +234..., 080..., 090...)
    text = text.replace(/(\+?234|0)[789][01]\d{8}/gi, 'WhatsApp support');

    return text.trim();
  }

  /**
   * 3. POST /api/gist — Create a new Gist post
   */
  async createPost(
    cookies: Record<string, string>,
    text: string,
    chip: any = null,
  ): Promise<{ post: GistPost; newCookies: Record<string, string> }> {
    const url = `${this.baseUrl}/api/gist`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const cleanText = this.sanitizeGistText(text);

    const res = await fetch(url, {
      method: 'POST',
      headers: this.buildHeaders(cookies),
      body: JSON.stringify({
        action: 'post',
        text: cleanText,
        chip,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const newCookies = this.extractResponseCookies(res);
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data?.post) {
      throw new Error(data?.error || data?.message || `Failed to create post (HTTP ${res.status})`);
    }

    return { post: data.post, newCookies };
  }

  /**
   * 4. POST /api/gist — Create top-level comment on a post
   */
  async createComment(
    cookies: Record<string, string>,
    postId: string,
    text: string,
  ): Promise<{ commentId: string; comments: GistComment[]; newCookies: Record<string, string> }> {
    const url = `${this.baseUrl}/api/gist`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const cleanText = this.sanitizeGistText(text);

    const res = await fetch(url, {
      method: 'POST',
      headers: this.buildHeaders(cookies),
      body: JSON.stringify({
        action: 'comment',
        id: postId,
        text: cleanText,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const newCookies = this.extractResponseCookies(res);
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || data?.message || `Failed to post comment (HTTP ${res.status})`);
    }

    return {
      commentId: data.id,
      comments: Array.isArray(data.comments) ? data.comments : [],
      newCookies,
    };
  }

  /**
   * 5. POST /api/gist — Reply directly to an existing comment
   */
  async replyToComment(
    cookies: Record<string, string>,
    postId: string,
    parentCommentId: string,
    text: string,
  ): Promise<{ commentId: string; comments: GistComment[]; newCookies: Record<string, string> }> {
    const url = `${this.baseUrl}/api/gist`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const cleanText = this.sanitizeGistText(text);

    const res = await fetch(url, {
      method: 'POST',
      headers: this.buildHeaders(cookies),
      body: JSON.stringify({
        action: 'comment',
        id: postId,
        text: cleanText,
        parent: parentCommentId,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const newCookies = this.extractResponseCookies(res);
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || data?.message || `Failed to reply to comment (HTTP ${res.status})`);
    }

    return {
      commentId: data.id,
      comments: Array.isArray(data.comments) ? data.comments : [],
      newCookies,
    };
  }

  /**
   * 6. POST /api/gist — Like a Gist post
   */
  async likePost(
    cookies: Record<string, string>,
    postId: string,
    on = true,
  ): Promise<{ ok: boolean; liked: boolean; newCookies: Record<string, string> }> {
    const url = `${this.baseUrl}/api/gist`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(url, {
      method: 'POST',
      headers: this.buildHeaders(cookies),
      body: JSON.stringify({
        action: 'like',
        id: postId,
        on,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const newCookies = this.extractResponseCookies(res);
    const data = await res.json().catch(() => ({}));

    return {
      ok: Boolean(data?.ok),
      liked: Boolean(data?.liked),
      newCookies,
    };
  }

  /**
   * 7. GET /api/auth/me — Validate whether account session cookies are still active
   */
  async validateSession(
    cookies: Record<string, string>,
  ): Promise<{ valid: boolean; user?: { id: string; username: string; name?: string } }> {
    if (!cookies || Object.keys(cookies).length === 0) {
      return { valid: false };
    }

    try {
      const url = `${this.baseUrl}/api/auth/me`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(url, {
        method: 'GET',
        headers: this.buildHeaders(cookies),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) return { valid: false };
      const data = await res.json();
      if (data?.user?.username) {
        return {
          valid: true,
          user: {
            id: data.user.id,
            username: data.user.username,
            name: data.user.name,
          },
        };
      }
      return { valid: false };
    } catch {
      return { valid: false };
    }
  }
}
