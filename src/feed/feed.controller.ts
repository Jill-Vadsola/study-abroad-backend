import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Request,
  UseGuards,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import { FeedService } from './feed.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('feed')
@UseGuards(JwtAuthGuard)
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  // Get user's personalized feed
  @Get()
  async getUserFeed(
    @Request() req,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '20'
  ) {
    const userId = req.user.id || req.user._id;
    return this.feedService.getUserFeed(
      userId.toString(),
      parseInt(page),
      parseInt(limit)
    );
  }

  // Create a new post
  @Post('posts')
  @HttpCode(HttpStatus.CREATED)
  async createPost(@Request() req, @Body() createPostDto: any) {
    const userId = req.user.id || req.user._id;
    return this.feedService.createPost(userId.toString(), createPostDto);
  }

  // Get posts by a specific user
  @Get('user/:userId')
  async getUserPosts(
    @Request() req,
    @Param('userId') targetUserId: string,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '20'
  ) {
    const requestingUserId = req.user.id || req.user._id;
    return this.feedService.getUserPosts(
      targetUserId,
      requestingUserId.toString(),
      parseInt(page),
      parseInt(limit)
    );
  }

  // Like/Unlike a post
  @Put('posts/:postId/like')
  async toggleLike(@Request() req, @Param('postId') postId: string) {
    const userId = req.user.id || req.user._id;
    return this.feedService.toggleLike(postId, userId.toString());
  }

  // Add comment to a post
  @Post('posts/:postId/comments')
  @HttpCode(HttpStatus.CREATED)
  async addComment(
    @Request() req,
    @Param('postId') postId: string,
    @Body('content') content: string
  ) {
    const userId = req.user.id || req.user._id;
    return this.feedService.addComment(postId, userId.toString(), content);
  }

  // Share a post
  @Post('posts/:postId/share')
  @HttpCode(HttpStatus.CREATED)
  async sharePost(@Request() req, @Param('postId') postId: string) {
    const userId = req.user.id || req.user._id;
    return this.feedService.sharePost(postId, userId.toString());
  }

  // Get user's activity feed
  @Get('activity')
  async getUserActivity(
    @Request() req,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '50'
  ) {
    const userId = req.user.id || req.user._id;
    return this.feedService.getUserActivity(
      userId.toString(),
      parseInt(page),
      parseInt(limit)
    );
  }

  // Log an activity (for frontend to log custom activities)
  @Post('activity/log')
  @HttpCode(HttpStatus.CREATED)
  async logActivity(
    @Request() req,
    @Body() body: {
      type: string;
      description: string;
      targetId?: string;
      targetModel?: string;
      metadata?: Record<string, any>;
    }
  ) {
    const userId = req.user.id || req.user._id;
    return this.feedService.logActivity(
      userId.toString(),
      body.type as any,
      body.description,
      body.targetId ? new (require('mongoose').Types.ObjectId)(body.targetId) : undefined,
      body.targetModel,
      body.metadata
    );
  }
}