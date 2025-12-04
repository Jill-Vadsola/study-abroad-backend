import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type FeedPostDocument = FeedPost & Document;

export enum PostType {
  TEXT = 'text',
  IMAGE = 'image',
  LINK = 'link',
  ACHIEVEMENT = 'achievement',
  EVENT = 'event',
  JOB_POSTING = 'job_posting',
}

export enum VisibilityLevel {
  PUBLIC = 'public',
  CONNECTIONS = 'connections',
  PRIVATE = 'private',
}

@Schema({ timestamps: true })
export class FeedPost {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  authorId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  content: string;

  @Prop({ type: String, enum: PostType, default: PostType.TEXT })
  type: PostType;

  @Prop({ type: String, enum: VisibilityLevel, default: VisibilityLevel.PUBLIC })
  visibility: VisibilityLevel;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ type: [String], default: [] })
  images: string[];

  @Prop({ type: String })
  linkUrl?: string;

  @Prop({ type: String })
  linkTitle?: string;

  @Prop({ type: String })
  linkDescription?: string;

  @Prop({ type: [{ userId: { type: Types.ObjectId, ref: 'User' }, createdAt: { type: Date, default: Date.now } }], default: [] })
  likes: { userId: Types.ObjectId; createdAt: Date }[];

  @Prop({ type: [{ 
    userId: { type: Types.ObjectId, ref: 'User' }, 
    content: String, 
    createdAt: { type: Date, default: Date.now } 
  }], default: [] })
  comments: { 
    userId: Types.ObjectId; 
    content: string; 
    createdAt: Date 
  }[];

  @Prop({ type: [{ type: Types.ObjectId, ref: 'User' }], default: [] })
  shares: Types.ObjectId[];

  @Prop({ default: 0 })
  viewCount: number;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;

  @Prop({ type: Date })
  scheduledAt?: Date;

  @Prop({ type: Object, default: {} })
  metadata: Record<string, any>;
}

export const FeedPostSchema = SchemaFactory.createForClass(FeedPost);