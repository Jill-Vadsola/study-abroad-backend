import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type EventDocument = Event & Document;

export enum EventType {
  WEBINAR = 'Webinar',
  WORKSHOP = 'Workshop',
  CAREER_FAIR = 'Career Fair',
  SOCIAL = 'Social',
  CONFERENCE = 'Conference',
}

@Schema()
export class EventSpeaker {
  @Prop()
  name: string;

  @Prop()
  title: string;

  @Prop()
  bio: string;

  @Prop()
  imageUrl?: string;
}

@Schema({ timestamps: true })
export class Event {
  _id?: Types.ObjectId;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true, enum: EventType })
  type: EventType;

  @Prop({ required: true })
  description: string;

  @Prop()
  date: Date;

  @Prop()
  time: string;

  @Prop()
  duration: string;

  @Prop()
  location: string;

  @Prop()
  organizer: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  organizerId?: Types.ObjectId;

  @Prop()
  organizerImageUrl?: string;

  @Prop({ required: true, default: 0 })
  maxAttendees: number;

  @Prop({ default: 0 })
  currentAttendees: number;

  @Prop([String])
  tags: string[];

  @Prop([EventSpeaker])
  speakers: EventSpeaker[];

  @Prop([String])
  agenda: string[];

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  imageUrl?: string;

  @Prop([{ type: Types.ObjectId, ref: 'User' }])
  registeredUsers: Types.ObjectId[];

  @Prop()
  registrationDeadline?: Date;

  @Prop()
  requiresRegistration: boolean;

  @Prop()
  eventUrl?: string;

  @Prop({ default: 0 })
  viewCount: number;
}

export const EventSchema = SchemaFactory.createForClass(Event);

// Indexes for efficient queries
EventSchema.index({ date: 1 });
EventSchema.index({ type: 1 });
EventSchema.index({ organizerId: 1 });
EventSchema.index({ isActive: 1 });
EventSchema.index({ createdAt: -1 });
