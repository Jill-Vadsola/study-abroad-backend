import { Injectable, BadRequestException, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Payment, PaymentDocument, PaymentStatus, RefundStatus } from '../schemas/payment.schema';

@Injectable()
export class StripeService {
  private stripe: Stripe;
  private readonly logger = new Logger(StripeService.name);

  constructor(
    private configService: ConfigService,
    @InjectModel(Payment.name) private paymentModel: Model<PaymentDocument>,
  ) {
    const stripeSecretKey = this.configService.get<string>('STRIPE_SECRET_KEY');
    if (!stripeSecretKey) {
      throw new Error('STRIPE_SECRET_KEY is not configured');
    }
    this.stripe = new Stripe(stripeSecretKey);
  }

  /**
   * Create a Payment Intent for a mentorship application
   * This pre-authorizes the payment without charging immediately
   */
  async createPaymentIntent(
    studentId: string,
    mentorId: string,
    connectionId: string,
    amount: number,
    mentorshipPrice: number,
    currency: string = 'usd',
  ): Promise<Payment> {
    try {
      // Create Stripe Payment Intent
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount, // Amount in cents
        currency,
        description: `Mentorship with mentor ${mentorId}`,
        metadata: {
          studentId,
          mentorId,
          connectionId,
          type: 'mentorship',
        },
      });

      // Save payment record to database
      const payment = await this.paymentModel.create({
        studentId,
        mentorId,
        connectionId,
        amount,
        currency,
        stripePaymentIntentId: paymentIntent.id,
        status: PaymentStatus.PAYMENT_INTENT_CREATED,
        mentorshipPrice,
      });

      this.logger.log(
        `Payment intent created: ${paymentIntent.id} for mentorship ${connectionId}`,
      );

      return payment;
    } catch (error) {
      this.logger.error(`Failed to create payment intent: ${error.message}`);
      throw new InternalServerErrorException(
        'Failed to create payment intent. Please try again.',
      );
    }
  }

  /**
   * Confirm a Payment Intent (charge the student)
   * Called when mentor accepts the mentorship request
   */
  async confirmPaymentIntent(
    paymentIntentId: string,
    paymentMethodId: string,
  ): Promise<Stripe.PaymentIntent> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.confirm(
        paymentIntentId,
        {
          payment_method: paymentMethodId,
          return_url: this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000',
        },
      );

      if (paymentIntent.status === 'succeeded') {
        // Update payment record
        const chargeId = (paymentIntent as any).charges?.data?.[0]?.id || paymentIntent.id;
        await this.paymentModel.findOneAndUpdate(
          { stripePaymentIntentId: paymentIntentId },
          {
            status: PaymentStatus.PAYMENT_INTENT_SUCCEEDED,
            stripeChargeId: chargeId,
            chargedAt: new Date(),
          },
        );

        this.logger.log(`Payment intent confirmed and charged: ${paymentIntentId}`);
      } else if (paymentIntent.status === 'requires_action') {
        // Payment requires additional action (3D Secure, etc.)
        this.logger.log(`Payment requires additional action: ${paymentIntentId}`);
      } else {
        // Payment failed
        await this.paymentModel.findOneAndUpdate(
          { stripePaymentIntentId: paymentIntentId },
          {
            status: PaymentStatus.PAYMENT_INTENT_FAILED,
          },
        );

        throw new BadRequestException('Payment failed. Please try again.');
      }

      return paymentIntent;
    } catch (error) {
      this.logger.error(`Failed to confirm payment intent: ${error.message}`);

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Failed to process payment. Please try again.',
      );
    }
  }

  /**
   * Get a Payment Intent to retrieve client secret for frontend
   */
  async getPaymentIntent(paymentIntentId: string): Promise<Stripe.PaymentIntent> {
    try {
      return await this.stripe.paymentIntents.retrieve(paymentIntentId);
    } catch (error) {
      this.logger.error(`Failed to retrieve payment intent: ${error.message}`);
      throw new InternalServerErrorException('Failed to retrieve payment details');
    }
  }

  /**
   * Cancel a Payment Intent
   * Called when mentor rejects the mentorship request or student cancels during pre-auth
   */
  async cancelPaymentIntent(paymentIntentId: string): Promise<Stripe.PaymentIntent> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.cancel(paymentIntentId);

      await this.paymentModel.findOneAndUpdate(
        { stripePaymentIntentId: paymentIntentId },
        {
          status: PaymentStatus.PAYMENT_INTENT_FAILED,
        },
      );

      this.logger.log(`Payment intent cancelled: ${paymentIntentId}`);
      return paymentIntent;
    } catch (error) {
      this.logger.error(`Failed to cancel payment intent: ${error.message}`);
      throw new InternalServerErrorException('Failed to cancel payment');
    }
  }

  /**
   * Create a Refund for a mentorship payment
   * Only allowed within 30 days of payment
   */
  async createRefund(
    paymentIntentId: string,
    refundReason: string,
  ): Promise<{ success: boolean; refundId?: string; error?: string }> {
    try {
      // Get payment record
      const payment = await this.paymentModel.findOne({ stripePaymentIntentId: paymentIntentId });

      if (!payment) {
        throw new BadRequestException('Payment record not found');
      }

      // Check if payment was successfully charged
      if (payment.status !== PaymentStatus.PAYMENT_INTENT_SUCCEEDED) {
        throw new BadRequestException('Only completed payments can be refunded');
      }

      // Check if within 30-day refund window
      if (!payment.chargedAt) {
        throw new BadRequestException('Payment has not been charged yet');
      }

      const chargedDate = new Date(payment.chargedAt);
      const now = new Date();
      const daysDiff = (now.getTime() - chargedDate.getTime()) / (1000 * 60 * 60 * 24);

      if (daysDiff > 30) {
        await this.paymentModel.findByIdAndUpdate(payment._id, {
          refundStatus: RefundStatus.REFUND_EXPIRED,
          refundReason,
          refundInitiatedAt: now,
        });

        return {
          success: false,
          error: 'Refund window has expired. Refunds are only available within 30 days of payment.',
        };
      }

      // Create refund in Stripe
      const refund = await this.stripe.refunds.create({
        payment_intent: paymentIntentId,
        reason: 'requested_by_customer',
        metadata: {
          refundReason,
        },
      });

      // Update payment record
      if (refund.status === 'succeeded') {
        await this.paymentModel.findByIdAndUpdate(payment._id, {
          status: PaymentStatus.PAYMENT_REFUNDED,
          refundStatus: RefundStatus.REFUND_SUCCEEDED,
          stripeRefundId: refund.id,
          refundedAmount: refund.amount,
          refundedAt: new Date(),
          refundReason,
          refundInitiatedAt: now,
        });

        this.logger.log(`Refund created successfully: ${refund.id}`);
      } else {
        await this.paymentModel.findByIdAndUpdate(payment._id, {
          refundStatus: RefundStatus.REFUND_FAILED,
          refundReason,
          refundInitiatedAt: now,
        });

        return {
          success: false,
          error: 'Refund processing failed. Please contact support.',
        };
      }

      return {
        success: true,
        refundId: refund.id,
      };
    } catch (error) {
      this.logger.error(`Failed to create refund: ${error.message}`);

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new InternalServerErrorException('Failed to process refund. Please try again.');
    }
  }

  /**
   * Get payment details from database
   */
  async getPaymentRecord(paymentIntentId: string): Promise<Payment> {
    const payment = await this.paymentModel.findOne({ stripePaymentIntentId: paymentIntentId });
    if (!payment) {
      throw new BadRequestException('Payment record not found');
    }
    return payment;
  }

  /**
   * Get payment by connection ID
   */
  async getPaymentByConnectionId(connectionId: string): Promise<Payment> {
    const payment = await this.paymentModel.findOne({ connectionId });
    if (!payment) {
      throw new BadRequestException('No payment found for this connection');
    }
    return payment;
  }
}
