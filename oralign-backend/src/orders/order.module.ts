import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { OrderController } from './controllers/order.controller';
import { ChunkedUploadService } from './services/chunked-upload.service';
import { OrderPdfService } from './services/order-pdf.service';
import { OrderService } from './services/order.service';
import { OrderFilesService } from './services/order-files.service';
import { OrderExportService } from './services/order-export.service';
import { TreatmentFeeService } from './services/treatment-fee.service';
import { UploadCleanupService } from './services/upload-cleanup.service';
import { OrderAuditService } from './services/order-audit.service';
import { WelcomeGiftService } from './services/welcome-gift.service';
import { WelcomeGiftController } from './controllers/welcome-gift.controller';
import { SupplementalOrderController } from './controllers/supplemental-order.controller';
import { SupplementalAudit } from './supplemental/supplemental-audit';
import { SupplementalChargeService } from './supplemental/supplemental-charge.service';
import { SupplementalClock } from './supplemental/supplemental-clock';
import { SupplementalOrderService } from './supplemental/supplemental-order.service';
import { SupplementalReviewService } from './supplemental/supplemental-review.service';
// UploadCleanupService is the app's single retention scheduler; the
// support-trash sweep itself lives in SupportService (which owns that
// model and the /uploads/support layout). SupportModule imports only
// PrismaModule, so there is no cycle.
import { SupportModule } from '../support/support.module';

@Module({
  imports: [PrismaModule, SupportModule],
  controllers: [
    OrderController,
    WelcomeGiftController,
    SupplementalOrderController,
  ],
  providers: [
    // Order domain, one concern per service (see each file's header):
    //   OrderService        - lifecycle: create / submit / status / bulk / odontogram + access guards
    //   OrderFilesService   - blob storage: upload / list / delete / download / chunked registration
    //   OrderExportService  - streaming lab ZIP + order-sheet PDF
    //   TreatmentFeeService - the flat treatment fee (pay / proof / confirm / admin lists)
    //   WelcomeGiftService  - once-per-doctor gift: banner status + waiver applied on submit
    //   SupplementalOrderService  - supplemental requests: eligibility, draft, submit
    //   SupplementalReviewService - admin review + rejected warranty → paid replacement
    //   SupplementalChargeService - admin sets the HT price of a chargeable request
    //   (pure rules of both live next to them in ./supplemental)
    OrderService,
    OrderAuditService,
    WelcomeGiftService,
    OrderFilesService,
    OrderExportService,
    TreatmentFeeService,
    OrderPdfService,
    ChunkedUploadService,
    UploadCleanupService,
    SupplementalOrderService,
    SupplementalReviewService,
    SupplementalChargeService,
    SupplementalAudit,
    SupplementalClock,
  ],
  exports: [
    OrderService,
    OrderFilesService,
    TreatmentFeeService,
    OrderAuditService,
    SupplementalOrderService,
    SupplementalReviewService,
  ],
})
export class OrderModule {}
