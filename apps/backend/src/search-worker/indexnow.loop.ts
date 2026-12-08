import { BeforeApplicationShutdown, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { IndexNowService, indexNowConfig } from '../indexnow/indexnow.service';
import { IntervalLoop } from './interval-loop';

const INDEXNOW_INTERVAL_MS = 10 * 60 * 1000;
// On start-up, look back this far, so a deploy right after a publish still submits it.
const STARTUP_LOOKBACK_MS = 30 * 60 * 1000;

/** Every 10 minutes, submits newly published or changed article and profile URLs to IndexNow. */
@Injectable()
export class IndexNowLoop implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(IndexNowLoop.name);
  private since = new Date(Date.now() - STARTUP_LOOKBACK_MS);
  private readonly loop = new IntervalLoop('indexnow', INDEXNOW_INTERVAL_MS, () => this.tick(), this.logger);

  constructor(private readonly indexNow: IndexNowService) {}

  onApplicationBootstrap(): void {
    if (!indexNowConfig()) {
      this.logger.log('IndexNow off (needs INDEXNOW_KEY and SITE_URL=https://growxq.com).');
      return;
    }
    this.loop.start();
    this.logger.log(`IndexNow loop started (every ${INDEXNOW_INTERVAL_MS / 60_000} min).`);
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.loop.stop();
  }

  // The mark moves forward only after a successful submit, so a failed one is retried next tick.
  async tick(): Promise<void> {
    const config = indexNowConfig();
    if (!config) return;
    const runStartedAt = new Date();
    const urls = await this.indexNow.changedUrls(config.site, this.since);
    if (await this.indexNow.submit(config, urls)) this.since = runStartedAt;
  }
}
