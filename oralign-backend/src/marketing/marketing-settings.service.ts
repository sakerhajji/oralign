import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException } from '../common/exceptions/app.exception';
import {
  parseIntegrations,
  publicTags,
  storedIntegrations,
  type MarketingIntegrations,
  type MarketingProvider,
} from './marketing-providers';

export interface MarketingSettingsView {
  integrations: MarketingIntegrations;
  /** Load the tags only after the visitor accepts the cookie banner. */
  consentRequired: boolean;
  updatedAt: string | null;
}

export interface PublicMarketingSettings {
  tags: Partial<Record<MarketingProvider, string>>;
  consentRequired: boolean;
}

/**
 * The singleton marketing settings row (Paramètres → Marketing): which
 * tags the public site loads, and whether a cookie banner gates them.
 * No row yet = nothing configured, consent required.
 */
@Injectable()
export class MarketingSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private findRow() {
    return this.prisma.marketingSettings.findFirst({
      orderBy: { createdAt: 'asc' },
    });
  }

  async getForAdmin(): Promise<MarketingSettingsView> {
    const row = await this.findRow();
    return {
      integrations: storedIntegrations(row?.integrations),
      consentRequired: row?.consentRequired ?? true,
      updatedAt: row?.updatedAt.toISOString() ?? null,
    };
  }

  async getPublic(): Promise<PublicMarketingSettings> {
    const row = await this.findRow();
    return {
      tags: publicTags(row?.integrations),
      consentRequired: row?.consentRequired ?? true,
    };
  }

  async update(
    input: { integrations: unknown; consentRequired: boolean },
    userId: string,
  ): Promise<MarketingSettingsView> {
    const { integrations, errors } = parseIntegrations(input.integrations);
    if (errors.length > 0) {
      throw new BadRequestException(
        'Some marketing tag IDs are not valid.',
        'MARKETING_INVALID_TAGS',
        { errors },
      );
    }
    const data = {
      integrations: integrations as unknown as Prisma.InputJsonValue,
      consentRequired: input.consentRequired,
      updatedById: userId,
    };
    const row = await this.findRow();
    if (row) {
      await this.prisma.marketingSettings.update({
        where: { id: row.id },
        data,
      });
    } else {
      await this.prisma.marketingSettings.create({ data });
    }
    return this.getForAdmin();
  }
}
