import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ChatMessageDocument = ChatMessage & Document;

@Schema({ timestamps: true })
export class ChatMessage {
  _id?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  senderId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  recipientId: Types.ObjectId;

  @Prop({ required: true })
  message: string;

  @Prop({ default: false })
  isRead: boolean;

  @Prop()
  messageType: string; // 'text', 'image', 'file'

  @Prop()
  attachmentUrl?: string;

  @Prop({ default: () => new Date() })
  timestamp: Date;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);

// Indexes for efficient queries
ChatMessageSchema.index({ senderId: 1, recipientId: 1 });
ChatMessageSchema.index({ createdAt: -1 });
ChatMessageSchema.index({ isRead: 1 });

@Schema({ timestamps: true })
export class ChatConversation {
  _id?: Types.ObjectId;

  @Prop([{ type: Types.ObjectId, ref: 'User' }])
  participants: Types.ObjectId[];

  @Prop({ unique: true, sparse: true })
  conversationId: string; // Deterministic ID based on sorted participant IDs

  @Prop({ type: Types.ObjectId, ref: 'ChatMessage' })
  lastMessageId?: Types.ObjectId;

  @Prop()
  lastMessageText?: string;

  @Prop({ type: Date })
  lastMessageTime?: Date;

  @Prop({ default: 0 })
  unreadCount: number;

  @Prop()
  isBlocked: boolean;
}

export const ChatConversationSchema = SchemaFactory.createForClass(
  ChatConversation,
);

// conversationId index is automatically created via unique: true and sparse: true on @Prop decorator
ChatConversationSchema.index({ participants: 1 });
ChatConversationSchema.index({ lastMessageTime: -1 });
