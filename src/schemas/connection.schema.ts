import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ConnectionDocument = Connection & Document;

export enum ConnectionStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
  BLOCKED = 'blocked',
}

export enum ConnectionType {
  STUDENT_TO_MENTOR = 'student_to_mentor',
  STUDENT_TO_UNIVERSITY = 'student_to_university',
  MENTOR_TO_STUDENT = 'mentor_to_student',
  MENTOR_TO_MENTOR = 'mentor_to_mentor',
  UNIVERSITY_TO_STUDENT = 'university_to_student',
  UNIVERSITY_TO_MENTOR = 'university_to_mentor',
}

@Schema({ timestamps: true })
export class Connection {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  fromUserId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  toUserId: Types.ObjectId;

  @Prop({ required: true, enum: ConnectionType })
  connectionType: ConnectionType;

  @Prop({
    required: true,
    enum: ConnectionStatus,
    default: ConnectionStatus.PENDING,
  })
  status: ConnectionStatus;

  @Prop()
  message?: string;

  @Prop()
  rejectionReason?: string;

  @Prop({ default: Date.now })
  requestedAt: Date;

  @Prop()
  respondedAt: Date;

  @Prop()
  lastMessageAt: Date;

  @Prop({ default: 0 })
  unreadCount: number;

  @Prop({ type: Object })
  metadata: {
    mentorshipAreas?: string[];
    programInterest?: string;
    goals?: string;
    availability?: string;
    preferredCommunication?: string;
  };

  // Mentorship payment fields (for student-to-mentor connections)
  @Prop({ type: Types.ObjectId, ref: 'Payment' })
  paymentId?: Types.ObjectId;

  @Prop({ default: false })
  isPaid: boolean; // True if mentorship requires payment

  @Prop({ default: null })
  mentorshipPrice?: number; // Price in cents at time of connection
}

export const ConnectionSchema = SchemaFactory.createForClass(Connection);

// Indexes for efficient queries
ConnectionSchema.index({ fromUserId: 1, toUserId: 1 }, { unique: true });
ConnectionSchema.index({ fromUserId: 1, status: 1 });
ConnectionSchema.index({ toUserId: 1, status: 1 });
ConnectionSchema.index({ connectionType: 1, status: 1 });
ConnectionSchema.index({ createdAt: -1 });
