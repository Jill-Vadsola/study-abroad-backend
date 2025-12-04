import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Resource, ResourceDocument } from './resource.schema';
import { CreateResourceDto, UpdateResourceDto } from './dto';

@Injectable()
export class ResourcesService {
  constructor(
    @InjectModel(Resource.name) private resourceModel: Model<ResourceDocument>,
  ) {}

  async create(createResourceDto: CreateResourceDto): Promise<Resource> {
    const resource = new this.resourceModel({
      ...createResourceDto,
      viewCount: 0,
      likedBy: [],
      isPublished: true,
      lastUpdated: new Date(),
    });
    return resource.save();
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    category?: string,
    search?: string,
  ): Promise<{ resources: Resource[]; total: number; pages: number }> {
    const query: any = { isPublished: true };

    if (category && category !== 'All') {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const total = await this.resourceModel.countDocuments(query);
    const resources = await this.resourceModel
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .exec();

    return {
      resources,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async findById(id: string): Promise<Resource> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid resource ID');
    }

    // Increment view count atomically and fetch updated resource
    const resource = await this.resourceModel
      .findByIdAndUpdate(
        id,
        { $inc: { viewCount: 1 } },
        { new: true },
      )
      .exec();

    if (!resource) {
      throw new NotFoundException(`Resource with ID ${id} not found`);
    }

    return resource;
  }

  async update(id: string, updateResourceDto: UpdateResourceDto): Promise<Resource> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid resource ID');
    }

    const updateData = {
      ...updateResourceDto,
      lastUpdated: new Date(),
    };

    const resource = await this.resourceModel
      .findByIdAndUpdate(id, updateData, { new: true })
      .exec();

    if (!resource) {
      throw new NotFoundException(`Resource with ID ${id} not found`);
    }

    return resource;
  }

  async remove(id: string): Promise<{ success: boolean; message: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid resource ID');
    }

    const resource = await this.resourceModel
      .findByIdAndUpdate(id, { isPublished: false }, { new: true })
      .exec();

    if (!resource) {
      throw new NotFoundException(`Resource with ID ${id} not found`);
    }

    return { success: true, message: 'Resource deleted successfully' };
  }

  async getByCategory(
    category: string,
    limit: number = 10,
  ): Promise<Resource[]> {
    const resources = await this.resourceModel
      .find({ category, isPublished: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();

    return resources;
  }

  async getPopularResources(limit: number = 5): Promise<Resource[]> {
    const resources = await this.resourceModel
      .find({ isPublished: true })
      .sort({ viewCount: -1 })
      .limit(limit)
      .exec();

    return resources;
  }

  async searchResources(
    query: string,
    limit: number = 10,
  ): Promise<Resource[]> {
    const resources = await this.resourceModel
      .find({
        isPublished: true,
        $or: [
          { title: { $regex: query, $options: 'i' } },
          { description: { $regex: query, $options: 'i' } },
          { tags: { $regex: query, $options: 'i' } },
        ],
      })
      .limit(limit)
      .exec();

    return resources;
  }

  async likeResource(
    resourceId: string,
    userId: string,
  ): Promise<{ success: boolean; message: string; likeCount: number }> {
    if (!Types.ObjectId.isValid(resourceId)) {
      throw new BadRequestException('Invalid resource ID');
    }

    const resource = await this.resourceModel.findById(resourceId).exec();
    if (!resource) {
      throw new NotFoundException(`Resource with ID ${resourceId} not found`);
    }

    const userObjectId = new Types.ObjectId(userId);

    // Check if already liked
    const isLiked = resource.likedBy.some((id) => id.equals(userObjectId));

    if (isLiked) {
      // Unlike
      resource.likedBy = resource.likedBy.filter(
        (id) => !id.equals(userObjectId),
      );
    } else {
      // Like
      resource.likedBy.push(userObjectId);
    }

    await resource.save();

    return {
      success: true,
      message: isLiked ? 'Resource unliked' : 'Resource liked',
      likeCount: resource.likedBy.length,
    };
  }

  async getLatestResources(limit: number = 5): Promise<Resource[]> {
    const resources = await this.resourceModel
      .find({ isPublished: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();

    return resources;
  }

  async getResourceStats(): Promise<any> {
    const stats = await this.resourceModel.aggregate([
      { $match: { isPublished: true } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          totalViews: { $sum: '$viewCount' },
        },
      },
      { $sort: { count: -1 } },
    ]);

    return stats;
  }
}
