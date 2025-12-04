import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum MentorshipStatus {
  PENDING = 'pending',           // Waiting for mentor to accept
  ACTIVE = 'active',             // Mentor accepted, mentorship ongoing
  COMPLETED = 'completed',       // Mentorship ended successfully
  CANCELLED = 'cancelled',       // Mentorship cancelled
}

@Schema({ timestamps: true })
export class Mentorship extends Document {
  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  studentId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  mentorId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'Connection',
    default: null,
  })
  connectionId?: Types.ObjectId;

  @Prop({
    enum: MentorshipStatus,
    default: MentorshipStatus.PENDING,
    index: true,
  })
  status: MentorshipStatus;

  // Mentorship Details
  @Prop({ type: String, maxlength: 1000 })
  applicationMessage: string;

  @Prop({ type: String, maxlength: 500 })
  goals?: string;

  @Prop({ type: String, maxlength: 500 })
  availability?: string;

  // Payment Information
  @Prop({ default: false })
  isPaid: boolean;

  @Prop({ type: Number, default: 0 })
  price: number; // in cents

  @Prop({ type: String, default: 'usd' })
  currency: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'Payment',
    default: null,
  })
  paymentId?: Types.ObjectId;

  // Payment Status
  @Prop({ type: String, default: null })
  paymentStatus?: string; // 'pending', 'charged', 'refunded'

  @Prop({ type: Date, default: null })
  chargedAt?: Date;

  @Prop({ type: Date, default: null })
  refundedAt?: Date;

  @Prop({ type: Number, default: 0 })
  refundedAmount?: number;

  // Mentorship Lifecycle
  @Prop({ type: Date, default: null })
  acceptedAt?: Date;

  @Prop({ type: Date, default: null })
  rejectionReason?: string;

  @Prop({ type: Date, default: null })
  rejectedAt?: Date;

  @Prop({ type: Date, default: null })
  completedAt?: Date;

  @Prop({ type: Date, default: null })
  cancelledAt?: Date;

  @Prop({ type: String, default: null })
  cancellationReason?: string;

  @Prop({ type: String, default: null })
  mentorNotes?: string;

  // Timestamps (auto-created by @Schema({ timestamps: true }))
  createdAt?: Date;
  updatedAt?: Date;
}

export const MentorshipSchema = SchemaFactory.createForClass(Mentorship);

// Indexes for better query performance
MentorshipSchema.index({ studentId: 1, createdAt: -1 });
MentorshipSchema.index({ mentorId: 1, createdAt: -1 });
MentorshipSchema.index({ status: 1, mentorId: 1 });
MentorshipSchema.index({ status: 1, studentId: 1 });
MentorshipSchema.index({ connectionId: 1 });
