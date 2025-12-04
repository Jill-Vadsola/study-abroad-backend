import {
  WebSocketGateway,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketServer,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Socket, Server } from 'socket.io';
import { ChatService } from './chat.service';
import { Injectable, Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
})
@Injectable()
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private logger: Logger = new Logger('ChatGateway');
  private userSockets = new Map<string, string>(); // userId -> socketId mapping

  constructor(private chatService: ChatService) {}

  handleConnection(client: Socket) {
    const userId = client.handshake.query.userId as string;
    if (userId) {
      this.userSockets.set(userId, client.id);
      this.logger.log(`User ${userId} connected with socket ${client.id}`);
      client.emit('connection_established', { message: 'Connected to chat server' });
    }
  }

  handleDisconnect(client: Socket) {
    for (const [userId, socketId] of this.userSockets.entries()) {
      if (socketId === client.id) {
        this.userSockets.delete(userId);
        this.logger.log(`User ${userId} disconnected`);
        break;
      }
    }
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { recipientId: string; message: string; messageType?: string },
  ) {
    try {
      const userId = client.handshake.query.userId as string;
      const { recipientId, message, messageType = 'text' } = data;

      // Save message to database
      const chatMessage = await this.chatService.sendMessage(
        userId,
        recipientId,
        message,
        messageType,
      );

      // Emit to recipient if they're connected
      const recipientSocketId = this.userSockets.get(recipientId);
      if (recipientSocketId) {
        this.server.to(recipientSocketId).emit('receive_message', {
          id: chatMessage._id,
          senderId: userId,
          message,
          messageType,
          timestamp: chatMessage.timestamp,
          isRead: false,
        });
      }

      // Confirm to sender
      client.emit('message_sent', {
        id: chatMessage._id,
        status: 'success',
      });
    } catch (error) {
      this.logger.error('Error sending message:', error);
      client.emit('error', { message: 'Failed to send message' });
    }
  }

  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { recipientId: string },
  ) {
    const userId = client.handshake.query.userId as string;
    const recipientSocketId = this.userSockets.get(data.recipientId);

    if (recipientSocketId) {
      this.server.to(recipientSocketId).emit('user_typing', {
        userId,
        isTyping: true,
      });
    }
  }

  @SubscribeMessage('stop_typing')
  handleStopTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { recipientId: string },
  ) {
    const userId = client.handshake.query.userId as string;
    const recipientSocketId = this.userSockets.get(data.recipientId);

    if (recipientSocketId) {
      this.server.to(recipientSocketId).emit('user_typing', {
        userId,
        isTyping: false,
      });
    }
  }

  @SubscribeMessage('mark_as_read')
  async handleMarkAsRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { messageIds: string[] },
  ) {
    try {
      await this.chatService.markAsRead(data.messageIds);
      client.emit('messages_marked_read', { status: 'success' });
    } catch (error) {
      this.logger.error('Error marking messages as read:', error);
      client.emit('error', { message: 'Failed to mark messages as read' });
    }
  }

  @SubscribeMessage('get_unread_count')
  async handleGetUnreadCount(@ConnectedSocket() client: Socket) {
    try {
      const userId = client.handshake.query.userId as string;
      const unreadCount = await this.chatService.getUnreadCount(userId);
      client.emit('unread_count', { count: unreadCount });
    } catch (error) {
      this.logger.error('Error getting unread count:', error);
      client.emit('error', { message: 'Failed to get unread count' });
    }
  }

  @SubscribeMessage('user_online')
  handleUserOnline(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { userId: string },
  ) {
    const onlineUsers = Array.from(this.userSockets.keys());
    this.server.emit('online_users', { users: onlineUsers });
  }

  isUserOnline(userId: string): boolean {
    return this.userSockets.has(userId);
  }
}
