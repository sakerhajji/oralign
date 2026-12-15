import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsObject } from 'class-validator';

export class UpdateMarketingSettingsDto {
  @ApiProperty({
    description:
      'Every integration by key: { id, enabled }. Keys and ID patterns: src/marketing/marketing-providers.ts.',
    example: { googleAnalytics: { id: 'G-ABC123XYZ9', enabled: true } },
  })
  @IsObject()
  integrations!: Record<string, unknown>;

  @ApiProperty({
    description: 'Load the tags only after the visitor accepts cookies.',
  })
  @IsBoolean()
  consentRequired!: boolean;
}
