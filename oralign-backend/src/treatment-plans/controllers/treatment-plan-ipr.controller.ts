import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { TreatmentPlanIpr, UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CurrentUser,
  JwtPayload,
} from '../../common/decorators/current-user.decorator';
import { TreatmentPlanIprService } from '../services/treatment-plan-ipr.service';
import {
  ReplaceTreatmentPlanIprContactDto,
  TreatmentPlanIprResponseDto,
  UpsertTreatmentPlanIprDto,
} from '../dto/treatment-plan-ipr.dto';

const ALL_AUTHED: UserRole[] = [
  UserRole.dentist,
  UserRole.admin,
  UserRole.super_admin,
  UserRole.designer,
];
const PLANNER: UserRole[] = [
  UserRole.admin,
  UserRole.super_admin,
  UserRole.designer,
];

function toResponse(row: TreatmentPlanIpr): TreatmentPlanIprResponseDto {
  return {
    id: row.id,
    treatmentPlanId: row.treatmentPlanId,
    fromTooth: row.fromTooth,
    toTooth: row.toTooth,
    value: row.value,
    step: row.step,
    note: row.note,
    createdById: row.createdById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * REST surface for the per-plan IPR table, scoped under the
 * treatment-plan id so URL ownership is obvious:
 *
 *   GET    /treatment-plans/:planId/iprs
 *   PUT    /treatment-plans/:planId/iprs/:fromTooth/:toTooth   (replace a contact's entries)
 *   DELETE /treatment-plans/:planId/iprs/:fromTooth/:toTooth   (clear a contact)
 *   PUT    /treatment-plans/:planId/iprs                       (legacy single-entry upsert)
 *
 * Read is open to anyone who can read the parent order (the doctor
 * sees the planner's IPR on their review screen). Writes are
 * planner-only — same gate as the rest of the treatment-plan editor.
 */
@ApiTags('treatment-plan-ipr')
@ApiBearerAuth('access-token')
@Controller('treatment-plans/:planId/iprs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...ALL_AUTHED)
export class TreatmentPlanIprController {
  constructor(private readonly service: TreatmentPlanIprService) {}

  @Get()
  @ApiOperation({
    summary: 'List IPR entries (per contact and step) of a treatment plan',
  })
  @ApiParam({ name: 'planId', type: String })
  @ApiOkResponse({ type: [TreatmentPlanIprResponseDto] })
  async list(
    @Param('planId') planId: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<TreatmentPlanIprResponseDto[]> {
    const rows = await this.service.list(planId, {
      userId: user.sub,
      role: user.role,
    });
    return rows.map(toResponse);
  }

  @Put(':fromTooth/:toTooth')
  @HttpCode(HttpStatus.OK)
  @Roles(...PLANNER)
  @ApiOperation({
    summary:
      "Replace a contact's IPR entries (one per aligner step). An empty list clears the contact.",
  })
  @ApiParam({ name: 'planId', type: String })
  @ApiParam({ name: 'fromTooth', type: Number })
  @ApiParam({ name: 'toTooth', type: Number })
  @ApiOkResponse({ type: [TreatmentPlanIprResponseDto] })
  async replaceContact(
    @Param('planId') planId: string,
    @Param('fromTooth', ParseIntPipe) fromTooth: number,
    @Param('toTooth', ParseIntPipe) toTooth: number,
    @Body() dto: ReplaceTreatmentPlanIprContactDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<TreatmentPlanIprResponseDto[]> {
    const rows = await this.service.replaceContact(
      planId,
      fromTooth,
      toTooth,
      dto,
      { userId: user.sub, role: user.role },
    );
    return rows.map(toResponse);
  }

  @Put()
  @HttpCode(HttpStatus.OK)
  @Roles(...PLANNER)
  @ApiOperation({
    summary:
      "LEGACY: create or update a contact's entry without a step (clients older than IPR steps)",
  })
  @ApiParam({ name: 'planId', type: String })
  @ApiOkResponse({ type: TreatmentPlanIprResponseDto })
  async upsert(
    @Param('planId') planId: string,
    @Body() dto: UpsertTreatmentPlanIprDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<TreatmentPlanIprResponseDto> {
    const row = await this.service.upsert(planId, dto, {
      userId: user.sub,
      role: user.role,
    });
    return toResponse(row);
  }

  @Delete(':fromTooth/:toTooth')
  @HttpCode(HttpStatus.OK)
  @Roles(...PLANNER)
  @ApiOperation({
    summary:
      'Remove every IPR entry of a contact. Idempotent — missing rows are a no-op.',
  })
  @ApiParam({ name: 'planId', type: String })
  @ApiParam({ name: 'fromTooth', type: Number })
  @ApiParam({ name: 'toTooth', type: Number })
  async remove(
    @Param('planId') planId: string,
    @Param('fromTooth', ParseIntPipe) fromTooth: number,
    @Param('toTooth', ParseIntPipe) toTooth: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<{ deleted: boolean }> {
    return this.service.remove(planId, fromTooth, toTooth, {
      userId: user.sub,
      role: user.role,
    });
  }
}
