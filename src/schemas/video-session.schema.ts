import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type VideoSessionDocument = VideoSession & Document;

export enum VideoSessionStatus {
  ACTIVE = 'active',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

@Schema({ timestamps: true })
export class VideoSession {
  @Prop({ type: Types.ObjectId, ref: 'Mentorship', required: true })
  mentorshipId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  studentId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  mentorId: Types.ObjectId;

  @Prop({ required: true })
  roomName: string; // Jitsi room identifier

  @Prop({ required: true })
  startTime: Date;

  @Prop()
  endTime?: Date;

  @Prop({ default: 3600 }) // 1 hour in seconds
  maxDuration: number;

  @Prop({
    required: true,
    enum: VideoSessionStatus,
    default: VideoSessionStatus.ACTIVE,
  })
  status: VideoSessionStatus;

  @Prop()
  endedBy?: string; // 'student' or 'mentor'

  @Prop()
  cancellationReason?: string;

  @Prop()
  notes?: string;
}

export const VideoSessionSchema = SchemaFactory.createForClass(VideoSession);

// Indexes for efficient queries
VideoSessionSchema.index({ mentorshipId: 1 });
VideoSessionSchema.index({ studentId: 1, mentorId: 1 });
VideoSessionSchema.index({ status: 1 });
VideoSessionSchema.index({ startTime: -1 });
VideoSessionSchema.index({ studentId: 1, createdAt: -1 });
