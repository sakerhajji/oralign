import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  IPR_MAX_ENTRIES_PER_CONTACT,
  IPR_NOTE_MAX_LENGTH,
  IPR_STEP_ABSOLUTE_MAX,
} from '../ipr/ipr-steps.rules';

/**
 * LEGACY payload (PUT /treatment-plans/:planId/iprs), kept for clients
 * older than IPR steps: it creates or updates the contact's step-less
 * row only, leaving its step entries alone. The step editor uses
 * ReplaceTreatmentPlanIprContactDto below.
 *
 * Why two tooth numbers instead of one anchor + neighbour: IPR is
 * inherently a between-tooth measurement (mesial/distal stripping
 * applied to the contact between two adjacent teeth). The previous
 * one-tooth model was a UX hack that fed straight into the constraint
 * conflicts the team kept hitting on the front-end.
 */
export class UpsertTreatmentPlanIprDto {
  @ApiProperty({
    example: 11,
    description: 'FDI tooth number of the "from" side of the contact.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(11)
  @Max(48)
  fromTooth!: number;

  @ApiProperty({
    example: 12,
    description: 'FDI tooth number of the "to" side of the contact.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(11)
  @Max(48)
  toTooth!: number;

  @ApiProperty({
    example: '0.2',
    description:
      'IPR amount in millimetres. Stored as a string so trailing zeros ' +
      'round-trip exactly through forms.',
  })
  @IsString()
  value!: string;

  @ApiProperty({
    required: false,
    description:
      'Optional "stripping" auxiliary value — semantics are clinic-specific ' +
      '(aligner step #, side, raw count).',
  })
  @IsOptional()
  @IsString()
  note?: string;
}

/**
 * One IPR entry of a contact: the amount removed at one aligner step.
 * The service checks the amount (0 < mm ≤ 1, two decimals) and the step
 * against the plan's aligner count (see ipr-steps.rules.ts).
 */
export class TreatmentPlanIprEntryDto {
  @ApiProperty({
    required: false,
    nullable: true,
    example: 12,
    description:
      'Aligner step (1-based) the amount is removed at. null only for the ' +
      "contact's legacy row written before steps existed.",
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(IPR_STEP_ABSOLUTE_MAX)
  step?: number | null;

  @ApiProperty({
    example: '0.3',
    description: 'Amount in mm; a comma is accepted ("0,3").',
  })
  @IsString()
  // Generous: a legacy row's free text is sent back as it was typed
  // (kept verbatim, ipr-steps.rules.ts); new amounts are checked there.
  @MaxLength(IPR_NOTE_MAX_LENGTH)
  value!: string;

  @ApiProperty({
    required: false,
    nullable: true,
    description: 'Legacy free-text note, echoed back to keep it on its row.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(IPR_NOTE_MAX_LENGTH)
  note?: string | null;
}

/**
 * PUT /treatment-plans/:planId/iprs/:fromTooth/:toTooth — the contact's
 * FULL entry list, written in one transaction (an empty list clears the
 * contact).
 */
export class ReplaceTreatmentPlanIprContactDto {
  @ApiProperty({ type: [TreatmentPlanIprEntryDto] })
  @IsArray()
  @ArrayMaxSize(IPR_MAX_ENTRIES_PER_CONTACT)
  @ValidateNested({ each: true })
  @Type(() => TreatmentPlanIprEntryDto)
  entries!: TreatmentPlanIprEntryDto[];
}

/**
 * Response shape — mirrors the Prisma row except `createdById` is
 * collapsed to a slim createdBy if the client asks for it (the
 * service can optionally include it).
 */
export class TreatmentPlanIprResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() treatmentPlanId!: string;
  @ApiProperty() fromTooth!: number;
  @ApiProperty() toTooth!: number;
  @ApiProperty() value!: string;
  @ApiProperty({
    required: false,
    nullable: true,
    description: 'Aligner step; null = written before steps existed.',
  })
  step?: number | null;
  @ApiProperty({ required: false, nullable: true }) note?: string | null;
  @ApiProperty({ required: false, nullable: true }) createdById?: string | null;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}
