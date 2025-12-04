import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Mentorship, MentorshipStatus } from '../schemas/mentorship.schema';
import { PaymentStatus } from '../schemas/payment.schema';
import { StripeService } from '../stripe/stripe.service';
import { PaymentService } from '../schemas/payment.service';

/**
 * MentorshipService
 *
 * Handles all mentorship-related operations including:
 * - Creating mentorship applications
 * - Accepting/rejecting applications
 * - Managing mentorship payments
 * - Tracking mentorship lifecycle
 */
@Injectable()
export class MentorshipService {
  constructor(
    @InjectModel(Mentorship.name) private mentorshipModel: Model<Mentorship>,
    private stripeService: StripeService,
    private paymentService: PaymentService,
  ) {}

  /**
   * Create a new mentorship application
   * Handles both free and paid mentorships
   */
  async applyForMentorship(
    studentId: string,
    mentorId: string,
    applicationMessage: string,
    goals?: string,
    availability?: string,
    mentorshipPrice?: number,
    paymentCurrency?: string,
  ) {
    // Check if student already applied to this mentor
    const existingApplication = await this.mentorshipModel.findOne({
      studentId: new Types.ObjectId(studentId),
      mentorId: new Types.ObjectId(mentorId),
      status: { $in: [MentorshipStatus.PENDING, MentorshipStatus.ACTIVE] },
    });

    if (existingApplication) {
      throw new ConflictException('You have already applied for mentorship with this mentor');
    }

    const isPaid = mentorshipPrice && mentorshipPrice > 0;

    // Create mentorship application
    const mentorship = new this.mentorshipModel({
      studentId: new Types.ObjectId(studentId),
      mentorId: new Types.ObjectId(mentorId),
      status: MentorshipStatus.PENDING,
      applicationMessage,
      goals,
      availability,
      isPaid,
      price: mentorshipPrice || 0,
      currency: paymentCurrency || 'usd',
    });

    await mentorship.save();

    // Create payment intent if paid mentorship
    let paymentIntentClientSecret: string | null = null;
    let paymentId: any = null;

    if (isPaid) {
      try {
        const payment = await this.stripeService.createPaymentIntent(
          studentId,
          mentorId,
          (mentorship._id as Types.ObjectId).toString(),
          mentorshipPrice,
          mentorshipPrice,
          paymentCurrency || 'usd',
        );

        // Update mentorship with payment reference
        const paymentDoc = payment as any;
        mentorship.paymentId = new Types.ObjectId(paymentDoc._id.toString());
        await mentorship.save();

        // Get the payment intent to return client secret
        const paymentIntent = await this.stripeService.getPaymentIntent(
          payment.stripePaymentIntentId,
        );
        paymentIntentClientSecret = (paymentIntent.client_secret as string) || null;
        paymentId = paymentDoc._id;
      } catch (error) {
        // Delete mentorship if payment intent creation fails
        await this.mentorshipModel.findByIdAndDelete(mentorship._id);
        throw error;
      }
    }

    return {
      success: true,
      message: isPaid
        ? `Application sent to mentor. Payment pre-authorized.`
        : `Application sent to mentor.`,
      mentorshipId: mentorship._id,
      isPaid,
      mentorshipPrice,
      paymentIntentClientSecret,
      paymentId,
    };
  }

  /**
   * Get pending mentorship applications for a mentor
   */
  async getPendingApplications(mentorId: string) {
    return this.mentorshipModel
      .find({
        mentorId: new Types.ObjectId(mentorId),
        status: MentorshipStatus.PENDING,
      })
      .populate('studentId', 'firstName lastName email profileImageUrl studentProfile')
      .sort({ createdAt: -1 });
  }

  /**
   * Get active mentorships for a mentor
   */
  async getActiveMentorships(mentorId: string) {
    return this.mentorshipModel
      .find({
        mentorId: new Types.ObjectId(mentorId),
        status: MentorshipStatus.ACTIVE,
      })
      .populate('studentId', 'firstName lastName email profileImageUrl studentProfile')
      .sort({ acceptedAt: -1 });
  }

  /**
   * Get student's active and pending mentorships
   */
  async getStudentMentorships(studentId: string) {
    return this.mentorshipModel
      .find({
        studentId: new Types.ObjectId(studentId),
        status: { $in: [MentorshipStatus.PENDING, MentorshipStatus.ACTIVE] },
      })
      .populate('mentorId', 'firstName lastName email profileImageUrl mentorProfile')
      .sort({ createdAt: -1 });
  }

  /**
   * Accept a mentorship application
   */
  async acceptMentorshipApplication(
    mentorshipId: string,
    mentorId: string,
  ) {
    const mentorship = await this.mentorshipModel.findById(mentorshipId);

    if (!mentorship) {
      throw new NotFoundException('Mentorship application not found');
    }

    if (mentorship.mentorId.toString() !== mentorId) {
      throw new BadRequestException('You can only accept your own mentorship requests');
    }

    if (mentorship.status !== MentorshipStatus.PENDING) {
      throw new BadRequestException(`Cannot accept mentorship with status: ${mentorship.status}`);
    }

    // If paid, confirm the payment
    if (mentorship.isPaid && mentorship.paymentId) {
      try {
        await this.paymentService.updatePaymentStatus(
          mentorship.paymentId.toString(),
          PaymentStatus.PAYMENT_INTENT_SUCCEEDED,
          {
            chargedAt: new Date(),
          },
        );

        mentorship.paymentStatus = 'charged';
        mentorship.chargedAt = new Date();
      } catch (error) {
        throw new BadRequestException(`Failed to process payment: ${error.message}`);
      }
    }

    mentorship.status = MentorshipStatus.ACTIVE;
    mentorship.acceptedAt = new Date();
    await mentorship.save();

    return {
      success: true,
      message: 'Mentorship application accepted',
      mentorshipId: mentorship._id,
    };
  }

  /**
   * Reject a mentorship application
   */
  async rejectMentorshipApplication(
    mentorshipId: string,
    mentorId: string,
    rejectionReason?: string,
  ) {
    const mentorship = await this.mentorshipModel.findById(mentorshipId);

    if (!mentorship) {
      throw new NotFoundException('Mentorship application not found');
    }

    if (mentorship.mentorId.toString() !== mentorId) {
      throw new BadRequestException('You can only reject your own mentorship requests');
    }

    if (mentorship.status !== MentorshipStatus.PENDING) {
      throw new BadRequestException(`Cannot reject mentorship with status: ${mentorship.status}`);
    }

    // If paid, attempt to cancel the payment intent
    if (mentorship.isPaid && mentorship.paymentId) {
      try {
        // Attempt to cancel the payment intent on Stripe
        // Note: Status will be updated by webhook when Stripe confirms cancellation
        await this.stripeService.cancelPaymentIntent(
          mentorship.paymentId.toString(),
        );
      } catch (error) {
        console.error('Failed to cancel payment:', error);
        // Continue with rejection even if payment cancellation fails
      }
    }

    mentorship.status = MentorshipStatus.CANCELLED;
    mentorship.rejectedAt = new Date();
    mentorship.rejectionReason = rejectionReason;
    await mentorship.save();

    return {
      success: true,
      message: 'Mentorship application rejected',
      mentorshipId: mentorship._id,
    };
  }

  /**
   * Check if mentorship already exists between student and mentor
   */
  async getMentorshipStatus(studentId: string, mentorId: string) {
    const mentorship = await this.mentorshipModel.findOne({
      studentId: new Types.ObjectId(studentId),
      mentorId: new Types.ObjectId(mentorId),
      status: { $in: [MentorshipStatus.PENDING, MentorshipStatus.ACTIVE] },
    });

    if (!mentorship) {
      return null;
    }

    return {
      mentorshipId: mentorship._id,
      status: mentorship.status,
      isPaid: mentorship.isPaid,
      price: mentorship.price,
      currency: mentorship.currency,
    };
  }

  /**
   * Get mentorship statistics for a mentor
   */
  async getMentorshipStats(mentorId: string) {
    const stats = await this.mentorshipModel.aggregate([
      {
        $match: {
          mentorId: new Types.ObjectId(mentorId),
        },
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalEarnings: {
            $sum: {
              $cond: [{ $eq: ['$status', MentorshipStatus.ACTIVE] }, '$price', 0],
            },
          },
        },
      },
    ]);

    return {
      pending: stats.find((s) => s._id === MentorshipStatus.PENDING)?.count || 0,
      active: stats.find((s) => s._id === MentorshipStatus.ACTIVE)?.count || 0,
      completed: stats.find((s) => s._id === MentorshipStatus.COMPLETED)?.count || 0,
      totalEarnings: stats.reduce((sum, s) => sum + (s.totalEarnings || 0), 0),
    };
  }
}
