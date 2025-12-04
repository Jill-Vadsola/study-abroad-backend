import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ActivityLogDocument = ActivityLog & Document;

export enum ActivityType {
  POST_CREATED = 'post_created',
  POST_LIKED = 'post_liked',
  POST_COMMENTED = 'post_commented',
  POST_SHARED = 'post_shared',
  CONNECTION_ACCEPTED = 'connection_accepted',
  CONNECTION_REQUESTED = 'connection_requested',
  PROFILE_UPDATED = 'profile_updated',
  EVENT_CREATED = 'event_created',
  EVENT_REGISTERED = 'event_registered',
  JOB_CREATED = 'job_created',
  JOB_SAVED = 'job_saved',
  JOB_APPLIED = 'job_applied',
  RESOURCE_CREATED = 'resource_created',
  RESOURCE_READ = 'resource_read',
  MENTOR_REQUEST = 'mentor_request',
  UNIVERSITY_APPLICATION = 'university_application',
  ACHIEVEMENT_EARNED = 'achievement_earned',
  MESSAGE_SENT = 'message_sent',
  GROUP_JOINED = 'group_joined',
}

@Schema({ timestamps: true })
export class ActivityLog {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: ActivityType, required: true })
  type: ActivityType;

  @Prop({ required: true, trim: true })
  description: string;

  @Prop({ type: Types.ObjectId, refPath: 'targetModel' })
  targetId?: Types.ObjectId;

  @Prop({ type: String })
  targetModel?: string; // 'User', 'FeedPost', 'Event', 'Job', etc.

  @Prop({ type: Object, default: {} })
  metadata: Record<string, any>;

  @Prop({ type: Boolean, default: true })
  isVisible: boolean;

  @Prop({ type: String, enum: ['low', 'medium', 'high'], default: 'medium' })
  priority: string;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'User' }], default: [] })
  relevantUsers: Types.ObjectId[]; // Users who should see this activity

  @Prop({ type: Date, default: Date.now })
  activityDate: Date;
}

export const ActivityLogSchema = SchemaFactory.createForClass(ActivityLog);