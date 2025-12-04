import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PaymentDocument = Payment & Document;

export enum PaymentStatus {
  PAYMENT_INTENT_CREATED = 'payment_intent_created', // Pre-authorized
  PAYMENT_INTENT_SUCCEEDED = 'payment_intent_succeeded', // Charged
  PAYMENT_INTENT_FAILED = 'payment_intent_failed', // Failed
  PAYMENT_REFUNDED = 'payment_refunded',
  PAYMENT_PARTIAL_REFUNDED = 'payment_partial_refunded',
  REFUND_FAILED = 'refund_failed',
}

export enum RefundStatus {
  REFUND_INITIATED = 'refund_initiated',
  REFUND_SUCCEEDED = 'refund_succeeded',
  REFUND_FAILED = 'refund_failed',
  REFUND_EXPIRED = 'refund_expired', // Outside 30-day window
}

@Schema({ timestamps: true })
export class Payment {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  studentId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  mentorId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Connection', required: true })
  connectionId: Types.ObjectId;

  @Prop({ required: true })
  amount: number; // Amount in cents (e.g., $99.99 = 9999)

  @Prop({ default: 'usd' })
  currency: string;

  // Stripe Payment Intent
  @Prop({ required: true })
  stripePaymentIntentId: string;

  @Prop({
    required: true,
    enum: PaymentStatus,
    default: PaymentStatus.PAYMENT_INTENT_CREATED,
  })
  status: PaymentStatus;

  // Charge information (populated when intent is confirmed)
  @Prop()
  stripeChargeId?: string;

  @Prop()
  chargedAt?: Date;

  // Refund information
  @Prop()
  refundReason?: string;

  @Prop()
  refundInitiatedAt?: Date;

  @Prop()
  refundedAt?: Date;

  @Prop()
  stripeRefundId?: string;

  @Prop({ default: 0 })
  refundedAmount: number; // Amount refunded in cents

  @Prop({ enum: RefundStatus })
  refundStatus?: RefundStatus;

  // Metadata
  @Prop()
  mentorshipPrice: number; // Original price at time of payment
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);

// Indexes for efficient queries
PaymentSchema.index({ studentId: 1, mentorId: 1 });
PaymentSchema.index({ connectionId: 1 });
PaymentSchema.index({ stripePaymentIntentId: 1 }, { unique: true });
PaymentSchema.index({ status: 1 });
PaymentSchema.index({ createdAt: -1 });
