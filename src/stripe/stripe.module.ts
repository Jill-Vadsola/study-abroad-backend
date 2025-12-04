import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { StripeService } from './stripe.service';
import { Payment, PaymentSchema } from '../schemas/payment.schema';

@Module({
  imports: [
    ConfigModule,
    MongooseModule.forFeature([{ name: Payment.name, schema: PaymentSchema }]),
  ],
  providers: [StripeService],
  exports: [StripeService],
})
export class StripeModule {}
