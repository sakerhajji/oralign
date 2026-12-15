import { Body, Controller, Get, Header, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { PublicReadThrottle } from '../common/decorators/public-read-throttle.decorator';
import {
  CurrentUser,
  type JwtPayload,
} from '../common/decorators/current-user.decorator';
import { ADMIN_ROLES } from '../common/access/caller';
import { UpdateMarketingSettingsDto } from './marketing-settings.dto';
import {
  MarketingSettingsService,
  type MarketingSettingsView,
  type PublicMarketingSettings,
} from './marketing-settings.service';

/** Admin: Paramètres → Marketing. */
@ApiTags('admin-marketing-settings')
@ApiBearerAuth('access-token')
@Controller('admin/marketing-settings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...ADMIN_ROLES)
export class MarketingSettingsController {
  constructor(private readonly service: MarketingSettingsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Every marketing integration (ID + on/off) and the consent switch.',
  })
  get(): Promise<MarketingSettingsView> {
    return this.service.getForAdmin();
  }

  @Put()
  @ApiOperation({
    summary:
      'Replace the marketing integrations. 400 MARKETING_INVALID_TAGS (details.errors) when an ID does not match its pattern, a key is unknown, or an integration is on without an ID.',
  })
  update(
    @Body() dto: UpdateMarketingSettingsDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<MarketingSettingsView> {
    return this.service.update(dto, user.sub);
  }
}

/**
 * Public: the tag IDs the showcase loads in the visitor's browser (they
 * are public by nature: every page that carries a tag shows its ID).
 * Own controller so the @Public() route never sits under a RolesGuard.
 */
@ApiTags('marketing-settings')
@Controller('marketing-settings')
export class PublicMarketingSettingsController {
  constructor(private readonly service: MarketingSettingsService) {}

  @Public()
  @PublicReadThrottle()
  @Get('public')
  @Header('Cache-Control', 'public, max-age=300')
  @ApiOperation({
    summary:
      'Enabled tag IDs by provider + whether consent is required. No auth.',
  })
  getPublic(): Promise<PublicMarketingSettings> {
    return this.service.getPublic();
  }
}
