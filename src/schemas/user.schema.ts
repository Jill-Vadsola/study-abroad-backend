import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type UserDocument = User & Document;

export enum EntityType {
  STUDENT = 'student',
  MENTOR = 'mentor',
  UNIVERSITY = 'university',
}

@Schema()
export class StudentProfile {
  @Prop()
  university: string;

  @Prop()
  major: string;

  @Prop()
  academicLevel: string;

  @Prop()
  destinationCountry: string;

  @Prop([String])
  interests: string[];
}

@Schema()
export class MentorProfile {
  @Prop()
  currentPosition: string;

  @Prop()
  company: string;

  @Prop()
  yearsOfExperience: number;

  @Prop([String])
  expertise: string[];

  @Prop([String])
  mentorshipAreas: string[];

  @Prop({ default: false })
  availableForMentoring: boolean;

  // Mentorship payment configuration
  @Prop({ default: 0 })
  mentorshipPrice: number; // Price in cents (e.g., $99.99 = 9999), 0 = free

  @Prop({ default: 'usd' })
  paymentCurrency: string;

  @Prop()
  stripeConnectedAccountId?: string; // Stripe Connect account for payouts
}

@Schema()
export class UniversityProfile {
  @Prop()
  universityName: string;

  @Prop()
  department: string;

  @Prop()
  contactPerson: string;

  @Prop()
  contactTitle: string;

  @Prop([String])
  academicPrograms: string[];

  @Prop()
  websiteUrl: string;

  @Prop({ default: false })
  acceptingStudents: boolean;
}

@Schema({ timestamps: true })
export class User {
  _id?: Types.ObjectId;

  @Prop({ required: true })
  firstName: string;

  @Prop({ required: true })
  lastName: string;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ required: true })
  password: string;

  @Prop({ required: true, enum: EntityType })
  entityType: EntityType;

  @Prop()
  phoneNumber: string;

  @Prop()
  country: string;

  @Prop()
  bio: string;

  @Prop({ type: StudentProfile })
  studentProfile?: StudentProfile;

  @Prop({ type: MentorProfile })
  mentorProfile?: MentorProfile;

  @Prop({ type: UniversityProfile })
  universityProfile?: UniversityProfile;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  lastLoginAt: Date;

  @Prop()
  profileImageUrl: string;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Index for efficient queries
// email index is automatically created via unique: true on @Prop decorator
UserSchema.index({ entityType: 1 });
UserSchema.index({ isActive: 1 });
