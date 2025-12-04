import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MentorshipController } from './mentorship.controller';
import { MentorshipService } from './mentorship.service';
import { Mentorship, MentorshipSchema } from '../schemas/mentorship.schema';
import { Payment, PaymentSchema } from '../schemas/payment.schema';
import { StripeModule } from '../stripe/stripe.module';
import { PaymentService } from '../schemas/payment.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Mentorship.name,
        schema: MentorshipSchema,
      },
      {
        name: Payment.name,
        schema: PaymentSchema,
      },
    ]),
    StripeModule,
  ],
  controllers: [MentorshipController],
  providers: [MentorshipService, PaymentService],
  exports: [MentorshipService],
})
export class MentorshipModule {}
