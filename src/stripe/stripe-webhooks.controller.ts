import {
  Controller,
  Post,
  Body,
  BadRequestException,
  Logger,
  RawBody,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import Stripe from 'stripe';
import { StripeService } from './stripe.service';
import { ConnectionsService } from '../connections/connections.service';
import { PaymentService } from '../schemas/payment.service';
import { PaymentStatus, RefundStatus } from '../schemas/payment.schema';

/**
 * Stripe Webhook Controller
 *
 * Handles asynchronous events from Stripe (payment confirmations, refunds, etc.)
 * Webhook Secret: Set STRIPE_WEBHOOK_SECRET in .env
 *
 * Setup Instructions:
 * 1. Get webhook secret from Stripe Dashboard
 * 2. Add to .env as STRIPE_WEBHOOK_SECRET
 * 3. Test with Stripe CLI: stripe listen --forward-to localhost:3001/api/webhooks/stripe
 */
@ApiTags('webhooks')
@Controller('webhooks')
export class StripeWebhooksController {
  private readonly logger = new Logger(StripeWebhooksController.name);
  private stripe: Stripe;
  private webhookSecret: string;

  constructor(
    private stripeService: StripeService,
    private connectionsService: ConnectionsService,
    private paymentService: PaymentService,
  ) {
    this.stripe = this.stripeService['stripe'] as Stripe; // Access private stripe instance
    this.webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
  }

  /**
   * Stripe Webhook Endpoint
   *
   * Receives events from Stripe and processes them
   * Requires raw body for signature verification
   *
   * Supported Events:
   * - payment_intent.succeeded - Payment completed successfully
   * - payment_intent.payment_failed - Payment failed
   * - charge.refunded - Refund completed
   * - charge.refund.updated - Refund status updated
   */
  @Post('stripe')
  @ApiOperation({
    summary: 'Stripe Webhook Endpoint',
    description: 'Receives webhook events from Stripe. Requires STRIPE_WEBHOOK_SECRET.',
  })
  @ApiResponse({
    status: 200,
    description: 'Webhook processed successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid signature or webhook secret',
  })
  async handleStripeWebhook(
    @RawBody() body: Buffer,
    @Body() req: Request,
  ) {
    // Get Stripe signature from headers
    const sig = (req.headers as any)['stripe-signature'] as string;

    if (!sig) {
      this.logger.warn('Missing Stripe signature header');
      throw new BadRequestException('Missing Stripe signature');
    }

    if (!this.webhookSecret) {
      this.logger.error('STRIPE_WEBHOOK_SECRET not configured');
      throw new BadRequestException('Webhook secret not configured');
    }

    let event: Stripe.Event;

    try {
      // Verify webhook signature
      event = this.stripe.webhooks.constructEvent(
        body,
        sig,
        this.webhookSecret,
      ) as Stripe.Event;
    } catch (err) {
      this.logger.error(`Webhook signature verification failed: ${err.message}`);
      throw new BadRequestException(`Webhook Error: ${err.message}`);
    }

    // Process events
    try {
      switch (event.type) {
        case 'payment_intent.succeeded':
          await this.handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent);
          break;

        case 'payment_intent.payment_failed':
          await this.handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent);
          break;

        case 'charge.refunded':
          await this.handleChargeRefunded(event.data.object as Stripe.Charge);
          break;

        case 'charge.dispute.created':
          await this.handleChargeDisputeCreated(event.data.object as Stripe.Dispute);
          break;

        default:
          this.logger.debug(`Unhandled event type: ${event.type}`);
      }

      return { received: true };
    } catch (err) {
      this.logger.error(`Error processing webhook event: ${err.message}`);
      // Still return 200 to acknowledge receipt
      return { received: true, error: err.message };
    }
  }

  /**
   * Handle payment_intent.succeeded event
   *
   * Triggered when payment is confirmed and charged
   */
  private async handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
    this.logger.log(`Payment succeeded: ${paymentIntent.id}`);

    try {
      // Find payment record by paymentIntentId
      const payment = await this.paymentService.findByPaymentIntentId(
        paymentIntent.id,
      );

      if (!payment) {
        this.logger.warn(`Payment record not found for intent: ${paymentIntent.id}`);
        return;
      }

      // Update payment status
      // Get charge ID from payment intent (it's stored in the latest_charge field)
      const chargeId = (paymentIntent as any).latest_charge ||
                       (paymentIntent as any).charges?.data?.[0]?.id;

      await this.paymentService.updatePaymentStatus(
        (payment as any)._id.toString(),
        PaymentStatus.PAYMENT_INTENT_SUCCEEDED,
        {
          stripeChargeId: chargeId,
          chargedAt: new Date(),
        },
      );

      // Optional: Send email notification to student
      this.logger.log(`Payment status updated for connection: ${payment.connectionId}`);
    } catch (err) {
      this.logger.error(`Failed to handle payment success: ${err.message}`);
    }
  }

  /**
   * Handle payment_intent.payment_failed event
   *
   * Triggered when payment fails
   */
  private async handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
    this.logger.log(`Payment failed: ${paymentIntent.id}`);

    try {
      const payment = await this.paymentService.findByPaymentIntentId(
        paymentIntent.id,
      );

      if (!payment) {
        this.logger.warn(`Payment record not found for intent: ${paymentIntent.id}`);
        return;
      }

      // Update payment status
      await this.paymentService.updatePaymentStatus(
        (payment as any)._id.toString(),
        PaymentStatus.PAYMENT_INTENT_FAILED,
        {
          failureReason: paymentIntent.last_payment_error?.message,
        },
      );

      // Reject connection if it exists
      if (payment.connectionId) {
        await this.connectionsService.rejectMentorshipRequest(
          payment.connectionId.toString(),
          'Payment processing failed',
        );
      }

      this.logger.log(`Connection rejected due to payment failure: ${payment.connectionId}`);
    } catch (err) {
      this.logger.error(`Failed to handle payment failure: ${err.message}`);
    }
  }

  /**
   * Handle charge.refunded event
   *
   * Triggered when a charge is refunded
   */
  private async handleChargeRefunded(charge: Stripe.Charge) {
    this.logger.log(`Charge refunded: ${charge.id}`);

    try {
      // Find payment by charge ID
      const payment = await this.paymentService.findByChargeId(charge.id);

      if (!payment) {
        this.logger.warn(`Payment record not found for charge: ${charge.id}`);
        return;
      }

      // Update refund status
      await this.paymentService.updateRefundStatus(
        (payment as any)._id.toString(),
        RefundStatus.REFUND_SUCCEEDED,
        {
          stripeRefundId: charge.refunded ? charge.refunded : undefined,
          refundedAt: new Date(),
        },
      );

      this.logger.log(`Refund status updated for payment: ${(payment as any)._id}`);
    } catch (err) {
      this.logger.error(`Failed to handle refund event: ${err.message}`);
    }
  }

  /**
   * Handle charge.dispute.created event
   *
   * Triggered when a charge is disputed (chargeback)
   */
  private async handleChargeDisputeCreated(dispute: Stripe.Dispute) {
    this.logger.warn(`Dispute created for charge: ${dispute.charge}`);

    try {
      // Find payment by charge ID
      const payment = await this.paymentService.findByChargeId(dispute.charge as string);

      if (!payment) {
        this.logger.warn(`Payment record not found for dispute charge: ${dispute.charge}`);
        return;
      }

      // Log dispute for review
      await this.paymentService.logDispute(
        (payment as any)._id.toString(),
        dispute.id,
        dispute.reason,
      );

      // Optional: Mark connection as disputed
      this.logger.warn(`Dispute logged for connection: ${payment.connectionId}`);
    } catch (err) {
      this.logger.error(`Failed to handle dispute event: ${err.message}`);
    }
  }
}
