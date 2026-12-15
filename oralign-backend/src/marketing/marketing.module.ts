import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import {
  MarketingSettingsController,
  PublicMarketingSettingsController,
} from './marketing-settings.controller';
import { MarketingSettingsService } from './marketing-settings.service';

/** Marketing integrations (Google, Meta, TikTok, OpenAI… tags) for the public site. */
@Module({
  imports: [PrismaModule],
  controllers: [MarketingSettingsController, PublicMarketingSettingsController],
  providers: [MarketingSettingsService],
})
export class MarketingModule {}
