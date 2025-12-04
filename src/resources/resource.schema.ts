import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ResourceDocument = Resource & Document;

export enum ResourceCategory {
  SCHOLARSHIPS = 'Scholarships',
  VISA = 'Visa',
  HOUSING = 'Housing',
  BANKING = 'Banking',
  LANGUAGE = 'Language',
  CAREER = 'Career',
  HEALTH = 'Health',
  CULTURE = 'Culture',
}

@Schema()
export class ResourceSection {
  @Prop()
  title: string;

  @Prop()
  content: string;

  @Prop([String])
  tips: string[];
}

@Schema({ timestamps: true })
export class Resource {
  _id?: Types.ObjectId;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true, enum: ResourceCategory })
  category: ResourceCategory;

  @Prop({ required: true })
  description: string;

  @Prop({ required: true })
  overview: string;

  @Prop([ResourceSection])
  sections: ResourceSection[];

  @Prop([String])
  resources: string[];

  @Prop([String])
  tags: string[];

  @Prop()
  authorName?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  authorId?: Types.ObjectId;

  @Prop({ type: Date, default: () => new Date() })
  lastUpdated: Date;

  @Prop()
  readTime: string;

  @Prop()
  imageUrl?: string;

  @Prop({ default: true })
  isPublished: boolean;

  @Prop({ default: 0 })
  viewCount: number;

  @Prop([{ type: Types.ObjectId, ref: 'User' }])
  likedBy: Types.ObjectId[];

  @Prop()
  sourceUrl?: string;

  @Prop()
  relatedResourceIds?: Types.ObjectId[];
}

export const ResourceSchema = SchemaFactory.createForClass(Resource);

// Indexes for efficient queries
ResourceSchema.index({ category: 1 });
ResourceSchema.index({ tags: 1 });
ResourceSchema.index({ isPublished: 1 });
ResourceSchema.index({ createdAt: -1 });
ResourceSchema.index({ lastUpdated: -1 });
