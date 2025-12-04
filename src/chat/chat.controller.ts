import {
  Controller,
  Get,
  Post,
  Body,
  Delete,
  Param,
  UseGuards,
  Request,
  ValidationPipe,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('chat')
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('send')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send a chat message' })
  @ApiResponse({
    status: 201,
    description: 'Message sent successfully',
  })
  async sendMessage(
    @Request() req,
    @Body(ValidationPipe)
    messageData: {
      recipientId: string;
      message: string;
      messageType?: string;
      attachmentUrl?: string;
    },
  ) {
    const chatMessage = await this.chatService.sendMessage(
      req.user.id,
      messageData.recipientId,
      messageData.message,
      messageData.messageType,
      messageData.attachmentUrl,
    );

    return {
      success: true,
      message: 'Message sent successfully',
      data: chatMessage,
    };
  }

  @Get('conversation/:userId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get conversation with another user' })
  @ApiResponse({
    status: 200,
    description: 'Conversation retrieved successfully',
  })
  async getConversation(
    @Request() req,
    @Param('userId') userId: string,
    @Query('limit') limit: number = 50,
  ) {
    const messages = await this.chatService.getConversation(
      req.user.id,
      userId,
      limit,
    );

    return {
      success: true,
      data: messages,
    };
  }

  @Get('conversations')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all user conversations' })
  @ApiResponse({
    status: 200,
    description: 'Conversations retrieved successfully',
  })
  async getUserConversations(@Request() req) {
    const conversations = await this.chatService.getUserConversations(
      req.user.id,
    );

    return {
      success: true,
      data: conversations,
    };
  }

  @Get('unread-count')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get unread message count' })
  @ApiResponse({
    status: 200,
    description: 'Unread count retrieved successfully',
  })
  async getUnreadCount(@Request() req) {
    const unreadCount = await this.chatService.getUnreadCount(req.user.id);

    return {
      success: true,
      unreadCount,
    };
  }

  @Post('mark-as-read')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark messages as read' })
  @ApiResponse({
    status: 200,
    description: 'Messages marked as read',
  })
  async markAsRead(
    @Request() req,
    @Body(ValidationPipe) data: { messageIds: string[] },
  ) {
    await this.chatService.markAsRead(data.messageIds);

    return {
      success: true,
      message: 'Messages marked as read',
    };
  }

  @Delete('message/:messageId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a message' })
  @ApiResponse({
    status: 200,
    description: 'Message deleted successfully',
  })
  async deleteMessage(
    @Request() req,
    @Param('messageId') messageId: string,
  ) {
    await this.chatService.deleteMessage(messageId, req.user.id);

    return {
      success: true,
      message: 'Message deleted successfully',
    };
  }

  @Get('search')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Search chat messages' })
  @ApiResponse({
    status: 200,
    description: 'Search results retrieved successfully',
  })
  async searchConversations(
    @Request() req,
    @Query('query') query: string,
  ) {
    const messages = await this.chatService.searchConversations(
      req.user.id,
      query,
    );

    return {
      success: true,
      data: messages,
    };
  }
}
