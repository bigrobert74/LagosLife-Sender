import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AdvertisingAccountPoolService } from './advertising-account-pool.service';
import { AutonomousAdvertisingService } from './autonomous-advertising.service';
import { GistClientService } from './gist-client.service';
import { AdvertisingConfig } from './advertising.types';

@ApiTags('Admin AI Advertising & Gist Social Simulation')
@Controller('api/v1/admin/advertising')
export class AdvertisingController {
  constructor(
    private readonly accountPool: AdvertisingAccountPoolService,
    private readonly orchestrator: AutonomousAdvertisingService,
    private readonly gistClient: GistClientService,
  ) {}

  @Get('status')
  @ApiOperation({ summary: 'Get all 5 advertising accounts, automation state and config' })
  getStatus() {
    const accounts = this.accountPool.getAccounts();
    const config = this.orchestrator.getConfig();
    const logs = this.orchestrator.getLogs().slice(0, 15);

    const totalPosts = accounts.reduce((sum, a) => sum + (a.stats?.postsCount || 0), 0);
    const totalReplies = accounts.reduce((sum, a) => sum + (a.stats?.repliesCount || 0), 0);
    const totalLikes = accounts.reduce((sum, a) => sum + (a.stats?.likesGiven || 0), 0);

    return {
      success: true,
      data: {
        config,
        accounts,
        summary: {
          totalAccounts: accounts.length,
          connectedAccounts: accounts.filter((a) => a.status === 'CONNECTED').length,
          activeAutomation: config.enabled,
          totalPosts,
          totalReplies,
          totalLikes,
        },
        recentLogs: logs,
      },
    };
  }

  @Post('accounts/:id/login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Log into Lagos Life for an advertising account slot' })
  async loginAccount(@Param('id') id: string, @Body() body: any) {
    const res = await this.accountPool.loginAccount(id, body);
    return { success: true, data: res };
  }

  @Post('accounts/:id/verify-2fa')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify email 2FA code for an advertising account slot' })
  async verify2Fa(@Param('id') id: string, @Body() body: { code: string; password?: string }) {
    const res = await this.accountPool.verify2Fa(id, body.code, body.password);
    return { success: true, data: res };
  }

  @Post('accounts/:id/import-cookies')
  @HttpCode(200)
  @ApiOperation({ summary: 'Directly import browser cookies for an advertising account slot' })
  async importCookies(@Param('id') id: string, @Body() body: any) {
    const res = await this.accountPool.importCookies(id, body);
    return { success: true, data: res };
  }

  @Post('accounts/:id/toggle')
  @HttpCode(200)
  @ApiOperation({ summary: 'Enable or disable a specific advertising account slot' })
  toggleAccount(@Param('id') id: string, @Body() body: { enabled: boolean }) {
    const res = this.accountPool.toggleAccount(id, body.enabled);
    return { success: true, data: res };
  }

  @Patch('accounts/:id/persona')
  @ApiOperation({ summary: 'Update the promotional persona for an account slot' })
  updatePersona(@Param('id') id: string, @Body() body: any) {
    const res = this.accountPool.updatePersona(id, body);
    return { success: true, data: res };
  }

  @Delete('accounts/:id/disconnect')
  @ApiOperation({ summary: 'Disconnect an advertising account slot' })
  disconnectAccount(@Param('id') id: string) {
    const res = this.accountPool.disconnectAccount(id);
    return { success: true, data: res };
  }

  @Post('start')
  @HttpCode(200)
  @ApiOperation({ summary: 'Start autonomous Gist advertising across all active accounts' })
  startAutomation() {
    this.orchestrator.startAutomation();
    return { success: true, data: { enabled: true } };
  }

  @Post('pause')
  @HttpCode(200)
  @ApiOperation({ summary: 'Pause autonomous Gist advertising' })
  pauseAutomation() {
    this.orchestrator.pauseAutomation();
    return { success: true, data: { enabled: false } };
  }

  @Post('stop')
  @HttpCode(200)
  @ApiOperation({ summary: 'Stop autonomous Gist advertising and clear schedules' })
  stopAutomation() {
    this.orchestrator.stopAutomation();
    return { success: true, data: { enabled: false } };
  }

  @Post('accounts/:id/test-post')
  @HttpCode(200)
  @ApiOperation({ summary: 'Manually trigger an immediate promotional Gist post from a specific account' })
  async triggerTestPost(@Param('id') id: string) {
    const res = await this.orchestrator.triggerManualPost(id);
    return { success: true, data: res };
  }

  @Patch('config')
  @ApiOperation({ summary: 'Update advertising configuration (posting intervals, AI keys, website URL)' })
  updateConfig(@Body() body: Partial<AdvertisingConfig>) {
    const res = this.orchestrator.updateConfig(body);
    return { success: true, data: res };
  }

  @Get('logs')
  @ApiOperation({ summary: 'Retrieve full activity audit logs for advertising actions' })
  getLogs() {
    return { success: true, data: this.orchestrator.getLogs() };
  }

  @Get('feed')
  @ApiOperation({ summary: 'Preview live latest Gist feed using any active connected account' })
  async getLiveFeed() {
    const connected = this.accountPool.getAccounts().find((a) => a.status === 'CONNECTED');
    if (!connected) {
      return { success: false, message: 'No connected account available to inspect feed' };
    }
    const cookies = this.accountPool.getCookiesForAccount(connected.id);
    const posts = await this.gistClient.getFeed(cookies, 'latest');
    return { success: true, data: { posts } };
  }
}
