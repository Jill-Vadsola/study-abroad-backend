import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Payment, PaymentStatus, RefundStatus } from './payment.schema';

/**
 * PaymentService
 *
 * Handles all payment-related database operations
 * Used by StripeService and webhook handlers
 */
@Injectable()
export class PaymentService {
  constructor(
    @InjectModel(Payment.name) private paymentModel: Model<Payment>,
  ) {}

  /**
   * Create a new payment record
   */
  async create(paymentData: Partial<Payment>): Promise<Payment> {
    const payment = new this.paymentModel(paymentData);
    return payment.save();
  }

  /**
   * Find payment by ID
   */
  async findById(id: string): Promise<Payment> {
    const payment = await this.paymentModel.findById(id).exec();
    if (!payment) {
      throw new NotFoundException(`Payment not found: ${id}`);
    }
    return payment;
  }

  /**
   * Find payment by Payment Intent ID
   */
  async findByPaymentIntentId(paymentIntentId: string): Promise<Payment | null> {
    return this.paymentModel
      .findOne({ stripePaymentIntentId: paymentIntentId })
      .exec();
  }

  /**
   * Find payment by Charge ID
   */
  async findByChargeId(chargeId: string): Promise<Payment | null> {
    return this.paymentModel
      .findOne({ stripeChargeId: chargeId })
      .exec();
  }

  /**
   * Find payments by connection ID
   */
  async findByConnectionId(connectionId: string | Types.ObjectId): Promise<Payment[]> {
    return this.paymentModel
      .find({ connectionId })
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Find payments by student ID
   */
  async findByStudentId(studentId: string | Types.ObjectId): Promise<Payment[]> {
    return this.paymentModel
      .find({ studentId })
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Find payments by mentor ID
   */
  async findByMentorId(mentorId: string | Types.ObjectId): Promise<Payment[]> {
    return this.paymentModel
      .find({ mentorId })
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Update payment status
   */
  async updatePaymentStatus(
    paymentId: string,
    status: PaymentStatus,
    additionalData?: any,
  ): Promise<Payment> {
    const payment = await this.paymentModel.findByIdAndUpdate(
      paymentId,
      {
        paymentStatus: status,
        ...additionalData,
        updatedAt: new Date(),
      },
      { new: true },
    ).exec();

    if (!payment) {
      throw new NotFoundException(`Payment not found: ${paymentId}`);
    }

    return payment;
  }

  /**
   * Update refund status
   */
  async updateRefundStatus(
    paymentId: string,
    status: RefundStatus,
    additionalData?: any,
  ): Promise<Payment> {
    const payment = await this.paymentModel.findByIdAndUpdate(
      paymentId,
      {
        refundStatus: status,
        ...additionalData,
        updatedAt: new Date(),
      },
      { new: true },
    ).exec();

    if (!payment) {
      throw new NotFoundException(`Payment not found: ${paymentId}`);
    }

    return payment;
  }

  /**
   * Log dispute for a payment
   */
  async logDispute(
    paymentId: string,
    disputeId: string,
    reason: string,
  ): Promise<Payment> {
    const payment = await this.paymentModel.findByIdAndUpdate(
      paymentId,
      {
        disputeId,
        disputeReason: reason,
        updatedAt: new Date(),
      },
      { new: true },
    ).exec();

    if (!payment) {
      throw new NotFoundException(`Payment not found: ${paymentId}`);
    }

    return payment;
  }

  /**
   * Get payment summary for a connection
   */
  async getConnectionPaymentSummary(connectionId: string | Types.ObjectId): Promise<any> {
    const payments = await this.findByConnectionId(connectionId);

    if (payments.length === 0) {
      return null;
    }

    const payment = payments[0]; // Most recent

    return {
      paymentId: (payment as any)._id,
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency,
      chargedAt: payment.chargedAt,
      refundStatus: payment.refundStatus,
      refundAmount: payment.refundedAmount,
      refundedAt: payment.refundedAt,
      refundReason: payment.refundReason,
      chargeId: payment.stripeChargeId,
    };
  }

  /**
   * Calculate total revenue (sum of successful payments)
   */
  async getTotalRevenue(mentorId: string | Types.ObjectId): Promise<number> {
    const result = await this.paymentModel.aggregate([
      {
        $match: {
          mentorId: new Types.ObjectId(mentorId as string),
          paymentStatus: 'PAYMENT_INTENT_SUCCEEDED',
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);

    return result.length > 0 ? result[0].total : 0;
  }

  /**
   * Get payment statistics
   */
  async getPaymentStats(mentorId?: string | Types.ObjectId): Promise<any> {
    const matchStage = mentorId
      ? { $match: { mentorId: new Types.ObjectId(mentorId as string) } }
      : { $match: {} };

    const stats = await this.paymentModel.aggregate([
      matchStage,
      {
        $group: {
          _id: '$paymentStatus',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
        },
      },
    ]);

    return stats.reduce((acc, stat) => {
      acc[stat._id] = {
        count: stat.count,
        totalAmount: stat.totalAmount,
      };
      return acc;
    }, {});
  }

  /**
   * Check if payment intent exists and get its status
   */
  async getPaymentIntentStatus(paymentIntentId: string): Promise<any> {
    const payment = await this.findByPaymentIntentId(paymentIntentId);

    if (!payment) {
      return null;
    }

    return {
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency,
      createdAt: (payment as any).createdAt,
      chargedAt: payment.chargedAt,
    };
  }

  /**
   * Delete old payment records (for cleanup)
   */
  async deleteOlderThan(days: number): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    const result = await this.paymentModel.deleteMany({
      createdAt: { $lt: cutoffDate },
      paymentStatus: 'PAYMENT_INTENT_FAILED',
    }).exec();

    return result.deletedCount;
  }

  /**
   * Bulk update payments (for data corrections)
   */
  async bulkUpdateStatus(
    paymentIds: string[],
    status: PaymentStatus,
  ): Promise<number> {
    const result = await this.paymentModel.updateMany(
      { _id: { $in: paymentIds } },
      { paymentStatus: status, updatedAt: new Date() },
    ).exec();

    return result.modifiedCount;
  }
}
