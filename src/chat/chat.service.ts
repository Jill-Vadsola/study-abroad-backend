import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ChatMessage, ChatMessageDocument, ChatConversation } from './chat.schema';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(ChatMessage.name)
    private chatMessageModel: Model<ChatMessageDocument>,
    @InjectModel('ChatConversation')
    private chatConversationModel: Model<any>,
  ) {}

  async sendMessage(
    senderId: string,
    recipientId: string,
    message: string,
    messageType = 'text',
    attachmentUrl?: string,
  ): Promise<ChatMessage> {
    if (!Types.ObjectId.isValid(senderId) || !Types.ObjectId.isValid(recipientId)) {
      throw new BadRequestException('Invalid user IDs');
    }

    const senderObjectId = new Types.ObjectId(senderId);
    const recipientObjectId = new Types.ObjectId(recipientId);

    if (senderObjectId.equals(recipientObjectId)) {
      throw new BadRequestException('Cannot send message to yourself');
    }

    const chatMessage = new this.chatMessageModel({
      senderId: senderObjectId,
      recipientId: recipientObjectId,
      message,
      messageType,
      attachmentUrl,
      isRead: false,
      timestamp: new Date(),
    });

    await chatMessage.save();

    // Update or create conversation
    await this.updateConversation(senderObjectId, recipientObjectId, message);

    return chatMessage;
  }

  async getConversation(
    userId: string,
    otherUserId: string,
    limit = 50,
  ): Promise<ChatMessage[]> {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(otherUserId)) {
      throw new BadRequestException('Invalid user IDs');
    }

    const userObjectId = new Types.ObjectId(userId);
    const otherUserObjectId = new Types.ObjectId(otherUserId);

    const messages = await this.chatMessageModel
      .find({
        $or: [
          { senderId: userObjectId, recipientId: otherUserObjectId },
          { senderId: otherUserObjectId, recipientId: userObjectId },
        ],
      })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('senderId', 'firstName lastName profileImageUrl')
      .populate('recipientId', 'firstName lastName profileImageUrl')
      .exec();

    // Mark messages as read
    await this.chatMessageModel.updateMany(
      {
        senderId: otherUserObjectId,
        recipientId: userObjectId,
        isRead: false,
      },
      { isRead: true },
    );

    return messages.reverse();
  }

  async getUserConversations(userId: string): Promise<any[]> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const userObjectId = new Types.ObjectId(userId);

    // Get all unique users the current user has messaged
    const conversations = await this.chatMessageModel.aggregate([
      {
        $match: {
          $or: [{ senderId: userObjectId }, { recipientId: userObjectId }],
        },
      },
      // Sort by createdAt descending BEFORE grouping so $first gets the newest message
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            $cond: [
              { $eq: ['$senderId', userObjectId] },
              '$recipientId',
              '$senderId',
            ],
          },
          lastMessage: { $first: '$message' },
          lastMessageTime: { $first: '$createdAt' },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$recipientId', userObjectId] },
                    { $eq: ['$isRead', false] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { lastMessageTime: -1 } },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
    ]);

    return conversations;
  }

  async getUnreadCount(userId: string): Promise<number> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const userObjectId = new Types.ObjectId(userId);

    const unreadCount = await this.chatMessageModel.countDocuments({
      recipientId: userObjectId,
      isRead: false,
    });

    return unreadCount;
  }

  async markAsRead(messageIds: string[]): Promise<void> {
    const objectIds = messageIds.map((id) => new Types.ObjectId(id));
    await this.chatMessageModel.updateMany(
      { _id: { $in: objectIds } },
      { isRead: true },
    );
  }

  async deleteMessage(messageId: string, userId: string): Promise<void> {
    if (!Types.ObjectId.isValid(messageId)) {
      throw new BadRequestException('Invalid message ID');
    }

    const message = await this.chatMessageModel.findById(messageId);
    if (!message) {
      throw new NotFoundException('Message not found');
    }

    if (!message.senderId.equals(new Types.ObjectId(userId))) {
      throw new BadRequestException('You can only delete your own messages');
    }

    await this.chatMessageModel.findByIdAndDelete(messageId);
  }

  private async updateConversation(
    senderId: Types.ObjectId,
    recipientId: Types.ObjectId,
    message: string,
  ): Promise<void> {
    // Generate deterministic conversation ID (sorted participant IDs)
    const participants = [senderId.toString(), recipientId.toString()].sort();
    const conversationId = participants.join('_');

    // Find or create conversation using conversationId
    const conversation = await this.chatConversationModel.findOneAndUpdate(
      { conversationId },
      {
        $set: {
          lastMessageText: message,
          lastMessageTime: new Date(),
        },
        $setOnInsert: {
          conversationId,
          participants: [senderId, recipientId],
        },
      },
      { upsert: true, new: true },
    );
  }

  async searchConversations(
    userId: string,
    query: string,
  ): Promise<ChatMessage[]> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const userObjectId = new Types.ObjectId(userId);

    const messages = await this.chatMessageModel
      .find({
        $and: [
          {
            $or: [
              { senderId: userObjectId },
              { recipientId: userObjectId },
            ],
          },
          {
            message: { $regex: query, $options: 'i' },
          },
        ],
      })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('senderId', 'firstName lastName profileImageUrl')
      .populate('recipientId', 'firstName lastName profileImageUrl')
      .exec();

    return messages;
  }
}
