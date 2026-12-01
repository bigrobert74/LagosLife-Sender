import { Injectable, Logger } from '@nestjs/common';
import { PackagesService } from '../packages/packages.service';
import { AdvertisingAccount } from './advertising.types';

@Injectable()
export class PersonaGeneratorService {
  private readonly logger = new Logger(PersonaGeneratorService.name);

  constructor(private readonly packagesService: PackagesService) {}

  /**
   * Extract live pricing knowledge text from existing database packages
   */
  public async getPricingKnowledge(): Promise<string> {
    try {
      const allPackages = await this.packagesService.getAdminPackages();
      const settings = await this.packagesService.getSettings();
      const rates = allPackages
        .map((p) => `• ${p.name}: ${p.formattedGameAmount || p.gameCurrencyAmount} for ₦${Number(p.nairaPrice).toLocaleString()}`)
        .join('\n');

      return `LIVE PRICING CATALOG (lagoslife-sender dot pages dot dev):
${rates || '• High Roller VIP: ₦4,000 per 1 Trillion game cash\n• 500 Billion: ₦2,000\n• 100 Billion: ₦500\n• 50 Billion Starter: ₦300'}
Custom Rate: ₦${settings?.ratePerBillion || 4} per 1 Billion game cash (₦4,000 per 1 Trillion)
DELIVERY RULES:
• Maximum single in-game transfer batch: 100 Billion.
• In-game batch cooldown floor: 70 seconds.
• Orders exceeding 100B are delivered in automated 100B batches every 70s until fully fulfilled.
• Verification: Official 4-digit transfer PIN inside Lagos Life.
• 100% genuine peer-to-peer game dispatch. No game account password ever requested.
WEBSITE TO REFERENCE: lagoslife-sender dot pages dot dev (DO NOT USE HTTP OR RAW DOTS)`;
    } catch {
      return `LIVE PRICING CATALOG (lagoslife-sender dot pages dot dev):
• High Roller VIP: ₦4,000 per 1 Trillion game cash
• 500 Billion: ₦2,000
• 100 Billion: ₦500
• 50 Billion Starter: ₦300
WEBSITE TO REFERENCE: lagoslife-sender dot pages dot dev`;
    }
  }

  public formatWebsiteForGist(url: string): string {
    if (!url) return 'lagoslife-sender dot pages dot dev';
    let formatted = url
      .replace(/https?:\/\//gi, '')
      .replace(/www\./gi, '')
      .replace(/\/$/, '')
      .replace(/lagoslife-sender\.pages\.dev/gi, 'lagoslife-sender dot pages dot dev')
      .replace(/buylagoslifemoney\.shop/gi, 'lagoslife-sender dot pages dot dev')
      .replace(/\.pages\.dev/gi, ' dot pages dot dev')
      .replace(/\.shop/gi, ' dot shop')
      .replace(/\.com/gi, ' dot com')
      .replace(/\.dev/gi, ' dot dev')
      .trim();

    return formatted || 'lagoslife-sender dot pages dot dev';
  }

  /**
   * Generates a new promotional post tailored to the account's persona
   */
  async generateAdPost(
    account: AdvertisingAccount,
    websiteUrl: string,
    apiKey?: string,
    provider: 'gemini' | 'openai' | 'built-in' = 'built-in',
  ): Promise<string> {
    const knowledge = await this.getPricingKnowledge();
    const persona = account.persona;

    if (provider === 'gemini' && (apiKey || process.env.GEMINI_API_KEY)) {
      try {
        const generated = await this.callGemini(apiKey || process.env.GEMINI_API_KEY!, persona, knowledge, websiteUrl, 'post');
        if (generated && generated.length > 15) return generated;
      } catch (err: any) {
        this.logger.warn(`Gemini generation failed for @${account.username}: ${err.message}. Falling back.`);
      }
    } else if (provider === 'openai' && (apiKey || process.env.OPENAI_API_KEY)) {
      try {
        const generated = await this.callOpenAI(apiKey || process.env.OPENAI_API_KEY!, persona, knowledge, websiteUrl, 'post');
        if (generated && generated.length > 15) return generated;
      } catch (err: any) {
        this.logger.warn(`OpenAI generation failed for @${account.username}: ${err.message}. Falling back.`);
      }
    }

    return this.generateAlgorithmicPost(account, websiteUrl);
  }

  /**
   * Generates a contextual reply to a question or comment on Gist
   */
  async generateReply(
    account: AdvertisingAccount,
    parentPostText: string,
    commentText: string,
    commentAuthor: string,
    websiteUrl: string,
    apiKey?: string,
    provider: 'gemini' | 'openai' | 'built-in' = 'built-in',
  ): Promise<string> {
    const knowledge = await this.getPricingKnowledge();
    const persona = account.persona;

    if (provider === 'gemini' && (apiKey || process.env.GEMINI_API_KEY)) {
      try {
        const generated = await this.callGemini(
          apiKey || process.env.GEMINI_API_KEY!,
          persona,
          knowledge,
          websiteUrl,
          'reply',
          { commentText, commentAuthor, parentPostText },
        );
        if (generated && generated.length > 10) return generated;
      } catch (err: any) {
        this.logger.warn(`Gemini reply generation failed: ${err.message}`);
      }
    } else if (provider === 'openai' && (apiKey || process.env.OPENAI_API_KEY)) {
      try {
        const generated = await this.callOpenAI(
          apiKey || process.env.OPENAI_API_KEY!,
          persona,
          knowledge,
          websiteUrl,
          'reply',
          { commentText, commentAuthor, parentPostText },
        );
        if (generated && generated.length > 10) return generated;
      } catch (err: any) {
        this.logger.warn(`OpenAI reply generation failed: ${err.message}`);
      }
    }

    return this.generateAlgorithmicReply(account, commentAuthor, commentText, websiteUrl);
  }

  /**
   * Determines if a post or comment in the Gist feed is asking about game money
   */
  shouldReplyToContent(text: string): { shouldReply: boolean; topic?: string } {
    if (!text || text.length < 3) return { shouldReply: false };
    const lower = text.toLowerCase();

    // Avoid replying to our own domain mentions unless asking a question
    const isQuestion = lower.includes('?') || lower.includes('how') || lower.includes('where') || lower.includes('who') || lower.includes('price') || lower.includes('rate');

    const keywords = [
      'lagos life money',
      'buy money',
      'buy cash',
      'need money',
      'need cash',
      'fund account',
      'fund my account',
      'who sells money',
      'who is selling',
      'selling money',
      'how much for 1t',
      'how much for 100b',
      'how much is 1t',
      'how much is 100b',
      'how much for money',
      'trillion',
      'billion',
      'net worth',
      'broke',
      'i need 50b',
      'i need 100b',
      'i need 1t',
      'ladder',
      'grind',
    ];

    for (const kw of keywords) {
      if (lower.includes(kw)) {
        return { shouldReply: true, topic: kw };
      }
    }

    if (isQuestion && (lower.includes('cash') || lower.includes('money') || lower.includes('vendor') || lower.includes('rate'))) {
      return { shouldReply: true, topic: 'inquiry' };
    }

    return { shouldReply: false };
  }

  // --- LLM Providers ---

  private async callGemini(
    apiKey: string,
    persona: any,
    knowledge: string,
    websiteUrl: string,
    type: 'post' | 'reply',
    context?: { commentText?: string; commentAuthor?: string; parentPostText?: string },
  ): Promise<string> {
    const siteName = this.formatWebsiteForGist(websiteUrl);
    const prompt = type === 'post'
      ? `You are an official advertising agent on Lagos Life's social feed (Gist).
YOUR PERSONA:
Name: ${persona.name}
Role: ${persona.title}
Tone: ${persona.tone}
Writing Style: ${persona.writingStyle}
Focus: ${persona.focusArea}

ACCURATE PRODUCT KNOWLEDGE (DO NOT HALLUCINATE):
${knowledge}

GOAL: Write a short, natural, captivating Gist promotional post promoting ${siteName}.
STRICT LAGOS LIFE GIST MODERATION RULES:
1. The game server STRICTLY rejects any post containing links, emails, or phone numbers.
2. NEVER write "https://", "http://", or domain dots like ".shop" or ".com".
3. ALWAYS format the site name as "${siteName}".
4. NEVER include email addresses or phone numbers.
5. Keep it under 260 characters.
6. DO NOT make up fake customer reviews or pretend you are a buyer. You are a transparent, verified promoter/dispatcher.
7. Output ONLY the raw post text, no quotes or explanations.`
      : `You are replying to a customer inquiry on Lagos Life's Gist feed.
YOUR PERSONA:
Name: ${persona.name}
Writing Style: ${persona.writingStyle}

INQUIRY CONTEXT:
User @${context?.commentAuthor || 'player'} asked: "${context?.commentText}"
Original Post: "${context?.parentPostText}"

ACCURATE PRODUCT KNOWLEDGE:
${knowledge}

GOAL: Write a polite, helpful reply answering their question accurately and directing them to ${siteName}.
STRICT MODERATION RULES:
1. NO raw links (no https://, no http://, no ".shop"). Refer to "${siteName}".
2. NO emails or phone numbers.
3. Max 200 characters.
4. Quote accurate rates from knowledge.
5. Tag @${context?.commentAuthor || 'player'} politely.
6. Output ONLY the raw reply text.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 120, temperature: 0.7 },
        }),
      },
    );

    if (!res.ok) throw new Error(`Gemini API returned ${res.status}`);
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  }

  private async callOpenAI(
    apiKey: string,
    persona: any,
    knowledge: string,
    websiteUrl: string,
    type: 'post' | 'reply',
    context?: { commentText?: string; commentAuthor?: string; parentPostText?: string },
  ): Promise<string> {
    const siteName = this.formatWebsiteForGist(websiteUrl);
    const messages = [
      {
        role: 'system',
        content: `You are an official advertising agent in Lagos Life game (Gist). Persona: ${persona.name}. Tone: ${persona.tone}. Style: ${persona.writingStyle}.
Accurate knowledge:
${knowledge}
Strict moderation rules: NO raw links (no https://, no http://, no ".shop"). Refer to "${siteName}". NO emails or phone numbers. Transparent promoter, no fake testimonials, under 260 chars.`,
      },
      {
        role: 'user',
        content: type === 'post'
          ? `Write an engaging promotional post on Gist advertising ${siteName}. Output raw text only.`
          : `Reply to @${context?.commentAuthor}: "${context?.commentText}". Answer accurately with live rates and link to ${siteName}.`,
      },
    ];

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages,
        max_tokens: 120,
        temperature: 0.7,
      }),
    });

    if (!res.ok) throw new Error(`OpenAI API returned ${res.status}`);
    const data = await res.json();
    return data?.choices?.[0]?.message?.content?.trim() || '';
  }

  // --- Algorithmic Fallbacks (Rich variations, zero API key needed) ---

  private generateAlgorithmicPost(account: AdvertisingAccount, websiteUrl: string): string {
    const slot = account.slotNumber;
    const site = this.formatWebsiteForGist(websiteUrl);

    if (slot === 1) {
      // Official Treasury
      const templates = [
        `Lagos Life Treasury Update: Automated money fulfillment is fully operational. 70s batch pipeline delivering up to ₦100B per transfer. Fund your vault directly at ${site}`,
        `Skip the wait! Instant in-game cash deliveries are live on ${site}. Real-time verified bank processing with 100% peer security. Visit us today.`,
        `Attention Lagos Life citizens: Instant funding available for all characters. 50B starter packs to multi-Trillion VIP reserves ready for delivery at ${site}`,
      ];
      return templates[Math.floor(Math.random() * templates.length)];
    }

    if (slot === 2) {
      // High Roller VIP
      const templates = [
        `Climbing the Lagos Life leaderboard? High Roller VIP rates are now active at ₦4,000 / 1 Trillion. Custom Trillion orders ready on ${site} 💎`,
        `Top the Lagos ladder facts today! Trillionaires choose ${site} for bulk automated dispatch at ₦4,000/1T. Pure prestige.`,
        `Why stay unranked when you can own Lekki Phase 1? Get 1 Trillion in-game cash for just ₦4,000 at ${site}. Instant batch delivery! 🚀`,
      ];
      return templates[Math.floor(Math.random() * templates.length)];
    }

    if (slot === 3) {
      // Mainland Street Hustler
      const templates = [
        `My people how far! Why stress yourself grinding 24/7 when you fit fund your Lagos Life character sharp sharp? Check ${site} now, delivery dey enter fast fast!`,
        `No long cap! If you need game money wey legit and sweet, go straight to ${site}. Starter packs from 50B available, e choke! 🔥`,
        `Grind don tire you for Lagos? Relax, let automated dispatch handle your bag. Visit ${site} make you ball for Marina today!`,
      ];
      return templates[Math.floor(Math.random() * templates.length)];
    }

    if (slot === 4) {
      // Safety Specialist
      const templates = [
        `Player Safety Note: All transfers on ${site} use official in-game transfers with 4-digit PIN verification. We never ask for your password. Stay safe and fund securely!`,
        `Security First: 100% genuine peer-to-peer delivery for all Lagos Life packages. WhatsApp customer support is active 24/7. Order with peace of mind at ${site}`,
        `Don't risk your account with unauthorized exploits. Get clean in-game peer transfers through our verified automated pipeline on ${site}`,
      ];
      return templates[Math.floor(Math.random() * templates.length)];
    }

    // Night Owl & 24/7 Desk
    const templates = [
      `Late night Lagos gaming? Our automated money dispatch never sleeps! Instant bank confirmation and fast batch delivery live right now at ${site} ⚡`,
      `24/7 uptime active! Get your Lagos Life character funded in minutes, day or night, at ${site}. Up to 100B per 70s batch!`,
      `Midnight grind active? Grab 50B, 100B, or Trillions anytime on ${site}. Fast, automated, and secure.`,
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }

  private generateAlgorithmicReply(
    account: AdvertisingAccount,
    author: string,
    commentText: string,
    websiteUrl: string,
  ): string {
    const tag = author ? `@${author}` : 'Friend';
    const site = this.formatWebsiteForGist(websiteUrl);
    const lower = (commentText || '').toLowerCase();

    if (lower.includes('how much') || lower.includes('price') || lower.includes('rate')) {
      if (lower.includes('1t') || lower.includes('trillion')) {
        return `${tag} 1 Trillion is currently just ₦4,000 on our High Roller VIP package! You can order directly at ${site}`;
      }
      return `${tag} Rates start from 50B for ₦300 up to ₦4,000 per 1 Trillion! Check all live packages at ${site}`;
    }

    if (lower.includes('how to buy') || lower.includes('how do i') || lower.includes('where')) {
      return `${tag} Super simple! Just search ${site}, choose your amount, enter your character handle, and pay. Automated delivery starts right away!`;
    }

    if (lower.includes('legit') || lower.includes('safe') || lower.includes('ban') || lower.includes('real')) {
      return `${tag} 100% legit! Transfers are sent via genuine in-game peer delivery with your transfer PIN. Never asks for your password. Visit ${site}`;
    }

    if (lower.includes('fast') || lower.includes('instant') || lower.includes('how long')) {
      return `${tag} Delivery is automated! Sent in 100B chunks every 70s to comply with Lagos Life server rules. You can track progress live at ${site}`;
    }

    return `${tag} Hello! You can check our live rates and fund your Lagos Life character instantly at ${site}. Feel free to ask any questions!`;
  }
}
