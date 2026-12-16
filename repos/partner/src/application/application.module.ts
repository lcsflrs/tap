import { Module } from '@nestjs/common';
import { BarModule } from './bar/bar.module';
import { OperationModule } from './operation/operation.module';
import { PartnerModule } from './partner/partner.module';

@Module({ imports: [PartnerModule, OperationModule, BarModule] })
export class ApplicationModule {}
