import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { FeedPost, FeedPostDocument, PostType, VisibilityLevel } from '../schemas/feed-post.schema';
import { ActivityLog, ActivityLogDocument, ActivityType } from '../schemas/activity-log.schema';
import { User, UserDocument } from '../schemas/user.schema';
import { ConnectionsService } from '../connections/connections.service';

@Injectable()
export class FeedService {
  constructor(
    @InjectModel(FeedPost.name) private feedPostModel: Model<FeedPostDocument>,
    @InjectModel(ActivityLog.name) private activityLogModel: Model<ActivityLogDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private connectionsService: ConnectionsService,
  ) {}

  // Create a new feed post
  async createPost(userId: string, createPostDto: any) {
    try {
      const user = await this.userModel.findById(userId);
      if (!user) {
        throw new NotFoundException('User not found');
      }

      const newPost = new this.feedPostModel({
        authorId: userId,
        content: createPostDto.content,
        type: createPostDto.type || PostType.TEXT,
        visibility: createPostDto.visibility || VisibilityLevel.PUBLIC,
        tags: createPostDto.tags || [],
        images: createPostDto.images || [],
        linkUrl: createPostDto.linkUrl,
        linkTitle: createPostDto.linkTitle,
        linkDescription: createPostDto.linkDescription,
        metadata: createPostDto.metadata || {},
      });

      const savedPost = await newPost.save();

      // Log activity
      await this.logActivity(
        userId,
        ActivityType.POST_CREATED,
        `${user.firstName} ${user.lastName} created a new post`,
        savedPost._id as Types.ObjectId,
        'FeedPost',
        { postType: savedPost.type }
      );

      return this.getPostWithAuthor((savedPost._id as Types.ObjectId).toString());
    } catch (error) {
      console.error('Error creating post:', error);
      throw error;
    }
  }

  // Get user's feed (posts they can see)
  async getUserFeed(userId: string, page: number = 1, limit: number = 20) {
    try {
      const skip = (page - 1) * limit;
      
      // Get user's connections to determine what posts they can see
      const connections = await this.connectionsService.getUserConnections(userId);
      const connectionUserIds = connections.map(conn => conn.otherUser.id);
      
      // Build visibility query
      const visibilityQuery = {
        $or: [
          { visibility: VisibilityLevel.PUBLIC },
          { 
            visibility: VisibilityLevel.CONNECTIONS,
            authorId: { $in: [...connectionUserIds, new Types.ObjectId(userId)] }
          },
          { 
            visibility: VisibilityLevel.PRIVATE,
            authorId: new Types.ObjectId(userId)
          }
        ],
        isActive: true
      };

      const posts = await this.feedPostModel
        .find(visibilityQuery)
        .populate('authorId', 'firstName lastName profileImageUrl entityType mentorProfile.currentPosition universityProfile.universityName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      const totalPosts = await this.feedPostModel.countDocuments(visibilityQuery);

      return {
        posts: posts.map(post => this.formatPost(post)),
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(totalPosts / limit),
          totalPosts,
          hasNext: page < Math.ceil(totalPosts / limit),
          hasPrev: page > 1
        }
      };
    } catch (error) {
      console.error('Error fetching user feed:', error);
      return { posts: [], pagination: { currentPage: 1, totalPages: 0, totalPosts: 0 } };
    }
  }

  // Get posts by a specific user
  async getUserPosts(targetUserId: string, requestingUserId: string, page: number = 1, limit: number = 20) {
    try {
      const skip = (page - 1) * limit;
      
      // Check if requesting user can see target user's posts
      const canViewPrivate = targetUserId === requestingUserId;
      const connections = await this.connectionsService.getUserConnections(requestingUserId);
      const isConnected = connections.some(conn => conn.otherUser.id.toString() === targetUserId);

      let visibilityQuery: any = {
        authorId: new Types.ObjectId(targetUserId),
        isActive: true
      };

      if (canViewPrivate) {
        // User can see all their own posts
      } else if (isConnected) {
        // Connected users can see public and connections posts
        visibilityQuery.visibility = { $in: [VisibilityLevel.PUBLIC, VisibilityLevel.CONNECTIONS] };
      } else {
        // Non-connected users can only see public posts
        visibilityQuery.visibility = VisibilityLevel.PUBLIC;
      }

      const posts = await this.feedPostModel
        .find(visibilityQuery)
        .populate('authorId', 'firstName lastName profileImageUrl entityType mentorProfile.currentPosition universityProfile.universityName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      const totalPosts = await this.feedPostModel.countDocuments(visibilityQuery);

      return {
        posts: posts.map(post => this.formatPost(post)),
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(totalPosts / limit),
          totalPosts,
          hasNext: page < Math.ceil(totalPosts / limit),
          hasPrev: page > 1
        }
      };
    } catch (error) {
      console.error('Error fetching user posts:', error);
      return { posts: [], pagination: { currentPage: 1, totalPages: 0, totalPosts: 0 } };
    }
  }

  // Like/Unlike a post
  async toggleLike(postId: string, userId: string) {
    try {
      const post = await this.feedPostModel.findById(postId);
      if (!post) {
        throw new NotFoundException('Post not found');
      }

      const existingLikeIndex = post.likes.findIndex(
        like => like.userId.toString() === userId
      );

      if (existingLikeIndex > -1) {
        // Unlike the post
        post.likes.splice(existingLikeIndex, 1);
      } else {
        // Like the post
        post.likes.push({
          userId: new Types.ObjectId(userId),
          createdAt: new Date()
        });

        // Log activity for new likes only
        const user = await this.userModel.findById(userId);
        if (user && post.authorId.toString() !== userId) {
          await this.logActivity(
            userId,
            ActivityType.POST_LIKED,
            `${user.firstName} ${user.lastName} liked your post`,
            post._id as Types.ObjectId,
            'FeedPost',
            {},
            [post.authorId]
          );
        }
      }

      await post.save();
      return { 
        liked: existingLikeIndex === -1, 
        likesCount: post.likes.length,
        post: await this.getPostWithAuthor(postId)
      };
    } catch (error) {
      console.error('Error toggling like:', error);
      throw error;
    }
  }

  // Add comment to post
  async addComment(postId: string, userId: string, content: string) {
    try {
      const post = await this.feedPostModel.findById(postId);
      if (!post) {
        throw new NotFoundException('Post not found');
      }

      const user = await this.userModel.findById(userId);
      if (!user) {
        throw new NotFoundException('User not found');
      }

      const newComment = {
        userId: new Types.ObjectId(userId),
        content: content.trim(),
        createdAt: new Date()
      };

      post.comments.push(newComment);
      await post.save();

      // Log activity
      if (post.authorId.toString() !== userId) {
        await this.logActivity(
          userId,
          ActivityType.POST_COMMENTED,
          `${user.firstName} ${user.lastName} commented on your post`,
          post._id as Types.ObjectId,
          'FeedPost',
          { comment: content },
          [post.authorId]
        );
      }

      return { 
        comment: newComment,
        commentsCount: post.comments.length,
        post: await this.getPostWithAuthor(postId)
      };
    } catch (error) {
      console.error('Error adding comment:', error);
      throw error;
    }
  }

  // Share a post
  async sharePost(postId: string, userId: string) {
    try {
      const post = await this.feedPostModel.findById(postId);
      if (!post) {
        throw new NotFoundException('Post not found');
      }

      const userObjectId = new Types.ObjectId(userId);
      
      if (!post.shares.includes(userObjectId)) {
        post.shares.push(userObjectId);
        await post.save();

        // Log activity
        const user = await this.userModel.findById(userId);
        if (user && post.authorId.toString() !== userId) {
          await this.logActivity(
            userId,
            ActivityType.POST_SHARED,
            `${user.firstName} ${user.lastName} shared your post`,
            post._id as Types.ObjectId,
            'FeedPost',
            {},
            [post.authorId]
          );
        }
      }

      return { 
        shared: true, 
        sharesCount: post.shares.length,
        post: await this.getPostWithAuthor(postId)
      };
    } catch (error) {
      console.error('Error sharing post:', error);
      throw error;
    }
  }

  // Get user's activity feed
  async getUserActivity(userId: string, page: number = 1, limit: number = 50) {
    try {
      const skip = (page - 1) * limit;
      
      // Get activities relevant to the user
      const activities = await this.activityLogModel
        .find({
          $or: [
            { userId: new Types.ObjectId(userId) },
            { relevantUsers: new Types.ObjectId(userId) }
          ],
          isVisible: true
        })
        .populate('userId', 'firstName lastName profileImageUrl entityType')
        .populate('targetId')
        .sort({ activityDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      const totalActivities = await this.activityLogModel.countDocuments({
        $or: [
          { userId: new Types.ObjectId(userId) },
          { relevantUsers: new Types.ObjectId(userId) }
        ],
        isVisible: true
      });

      return {
        activities: activities.map(activity => this.formatActivity(activity)),
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(totalActivities / limit),
          totalActivities,
          hasNext: page < Math.ceil(totalActivities / limit),
          hasPrev: page > 1
        }
      };
    } catch (error) {
      console.error('Error fetching user activity:', error);
      return { activities: [], pagination: { currentPage: 1, totalPages: 0, totalActivities: 0 } };
    }
  }

  // Helper method to log activities
  async logActivity(
    userId: string,
    type: ActivityType,
    description: string,
    targetId?: Types.ObjectId,
    targetModel?: string,
    metadata: Record<string, any> = {},
    relevantUsers: Types.ObjectId[] = []
  ) {
    try {
      const activity = new this.activityLogModel({
        userId: new Types.ObjectId(userId),
        type,
        description,
        targetId,
        targetModel,
        metadata,
        relevantUsers,
        activityDate: new Date()
      });

      await activity.save();
      return activity;
    } catch (error) {
      console.error('Error logging activity:', error);
    }
  }

  // Helper method to get post with author details
  private async getPostWithAuthor(postId: string) {
    return this.feedPostModel
      .findById(postId)
      .populate('authorId', 'firstName lastName profileImageUrl entityType mentorProfile.currentPosition universityProfile.universityName')
      .lean()
      .then(post => post ? this.formatPost(post) : null);
  }

  // Helper method to format posts
  private formatPost(post: any) {
    return {
      id: post._id,
      content: post.content,
      type: post.type,
      visibility: post.visibility,
      tags: post.tags,
      images: post.images,
      linkUrl: post.linkUrl,
      linkTitle: post.linkTitle,
      linkDescription: post.linkDescription,
      author: {
        id: post.authorId._id,
        name: `${post.authorId.firstName} ${post.authorId.lastName}`,
        profileImage: post.authorId.profileImageUrl || '/api/placeholder/40/40',
        entityType: post.authorId.entityType,
        role: this.getUserRole(post.authorId)
      },
      stats: {
        likes: post.likes?.length || 0,
        comments: post.comments?.length || 0,
        shares: post.shares?.length || 0,
        views: post.viewCount || 0
      },
      interactions: {
        likes: post.likes || [],
        comments: (post.comments || []).map(comment => ({
          id: comment._id,
          userId: comment.userId,
          content: comment.content,
          createdAt: comment.createdAt
        }))
      },
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      metadata: post.metadata || {}
    };
  }

  // Helper method to format activities
  private formatActivity(activity: any) {
    return {
      id: activity._id,
      type: activity.type,
      description: activity.description,
      user: activity.userId ? {
        id: activity.userId._id,
        name: `${activity.userId.firstName} ${activity.userId.lastName}`,
        profileImage: activity.userId.profileImageUrl || '/api/placeholder/40/40',
        entityType: activity.userId.entityType
      } : null,
      target: activity.targetId,
      metadata: activity.metadata,
      timestamp: activity.activityDate,
      createdAt: activity.createdAt
    };
  }

  // Helper method to get user role
  private getUserRole(user: any): string {
    if (user.entityType === 'mentor') {
      return user.mentorProfile?.currentPosition || 'Mentor';
    } else if (user.entityType === 'university') {
      return user.universityProfile?.universityName || 'University Representative';
    } else {
      return 'Student';
    }
  }

  // Helper method to format time ago
  private formatTimeAgo(date: Date): string {
    const now = new Date();
    const diffInMs = now.getTime() - date.getTime();
    const diffInHours = diffInMs / (1000 * 60 * 60);
    const diffInDays = diffInHours / 24;

    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)} hour${Math.floor(diffInHours) !== 1 ? 's' : ''} ago`;
    } else if (diffInDays < 7) {
      return `${Math.floor(diffInDays)} day${Math.floor(diffInDays) !== 1 ? 's' : ''} ago`;
    } else {
      return date.toLocaleDateString();
    }
  }
}