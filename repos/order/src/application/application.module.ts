import { Module } from '@nestjs/common';
import { OrderModule } from './order/order.module';
import { SagaModule } from './saga/saga.module';

@Module({
  imports: [OrderModule, SagaModule],
  exports: [OrderModule, SagaModule],
})
export class ApplicationModule {}
