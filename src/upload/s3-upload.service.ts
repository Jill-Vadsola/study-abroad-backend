import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import { User, UserDocument } from '../schemas/user.schema';

export interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

@Injectable()
export class S3UploadService {
  private s3Client: S3Client | null;
  private bucketName: string;
  private region: string;

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {
    this.region = process.env.AWS_REGION || 'us-east-1';
    this.bucketName = process.env.AWS_S3_BUCKET_NAME || 'study-abroad-images';

    // Check AWS credentials
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

    if (!accessKeyId || !secretAccessKey) {
      console.warn(
        '⚠️  AWS credentials not configured. S3 uploads will be disabled. ' +
        'Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env to enable S3 uploads.'
      );
      this.s3Client = null;
      return;
    }

    this.s3Client = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });

    console.log('✅ AWS S3 is configured and ready for uploads');
  }

  // Helper to check if S3 is configured
  private ensureS3Configured(): void {
    if (!this.s3Client) {
      throw new BadRequestException(
        'S3 is not configured. Please set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in your .env file'
      );
    }
  }

  // Upload and process profile image to S3
  async uploadProfileImage(userId: string, file: UploadedFile): Promise<string> {
    try {
      this.ensureS3Configured();

      if (!file) {
        throw new BadRequestException('No file provided');
      }

      // Process image with Sharp
      const processedImageBuffer = await sharp(file.buffer)
        .resize(400, 400, {
          fit: 'cover',
          position: 'center'
        })
        .webp({ quality: 85 })
        .toBuffer();

      // Generate unique filename
      const fileExtension = 'webp';
      const fileName = `profiles/${userId}/${uuidv4()}.${fileExtension}`;

      // Upload to S3
      const uploadCommand = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: fileName,
        Body: processedImageBuffer,
        ContentType: 'image/webp',
        Metadata: {
          originalName: file.originalname,
          uploadedBy: userId,
          uploadedAt: new Date().toISOString(),
        },
      });

      await this.s3Client!.send(uploadCommand);

      // Generate public URL
      const imageUrl = `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${fileName}`;

      // Update user profile image URL in database
      await this.userModel.findByIdAndUpdate(userId, {
        profileImageUrl: imageUrl
      });

      return imageUrl;
    } catch (error) {
      console.error('Error uploading profile image to S3:', error);
      throw new BadRequestException('Failed to upload profile image');
    }
  }

  // Upload post images (multiple) to S3
  async uploadPostImages(userId: string, files: UploadedFile[]): Promise<string[]> {
    try {
      this.ensureS3Configured();

      if (!files || files.length === 0) {
        throw new BadRequestException('No files provided');
      }

      if (files.length > 5) {
        throw new BadRequestException('Maximum 5 images allowed per post');
      }

      const imageUrls: string[] = [];

      for (const [index, file] of files.entries()) {
        // Process image with Sharp
        const processedImageBuffer = await sharp(file.buffer)
          .resize(1200, 800, {
            fit: 'inside',
            withoutEnlargement: true
          })
          .webp({ quality: 90 })
          .toBuffer();

        // Generate unique filename
        const fileExtension = 'webp';
        const fileName = `posts/${userId}/${uuidv4()}-${index}.${fileExtension}`;

        // Upload to S3
        const uploadCommand = new PutObjectCommand({
          Bucket: this.bucketName,
          Key: fileName,
          Body: processedImageBuffer,
          ContentType: 'image/webp',
          Metadata: {
            originalName: file.originalname,
            uploadedBy: userId,
            uploadedAt: new Date().toISOString(),
            postIndex: index.toString(),
          },
        });

        await this.s3Client!.send(uploadCommand);

        // Generate public URL
        const imageUrl = `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${fileName}`;
        imageUrls.push(imageUrl);
      }

      return imageUrls;
    } catch (error) {
      console.error('Error uploading post images to S3:', error);
      throw new BadRequestException('Failed to upload post images');
    }
  }

  // Upload general file to S3
  async uploadFile(userId: string, file: UploadedFile, type: 'public' | 'profile' | 'posts' = 'public'): Promise<string> {
    try {
      this.ensureS3Configured();

      if (!file) {
        throw new BadRequestException('No file provided');
      }

      const isImage = file.mimetype.startsWith('image/');
      let processedBuffer = file.buffer;
      let contentType = file.mimetype;
      let fileExtension = file.originalname.split('.').pop()?.toLowerCase() || 'bin';

      // Process image files
      if (isImage) {
        let sharpInstance = sharp(file.buffer);
        
        if (type === 'profile') {
          sharpInstance = sharpInstance.resize(400, 400, {
            fit: 'cover',
            position: 'center'
          });
        } else {
          sharpInstance = sharpInstance.resize(1200, 800, {
            fit: 'inside',
            withoutEnlargement: true
          });
        }

        processedBuffer = await sharpInstance.webp({ quality: 85 }).toBuffer();
        contentType = 'image/webp';
        fileExtension = 'webp';
      }

      // Generate unique filename
      const fileName = `${type}/${userId}/${uuidv4()}.${fileExtension}`;

      // Upload to S3
      const uploadCommand = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: fileName,
        Body: processedBuffer,
        ContentType: contentType,
        Metadata: {
          originalName: file.originalname,
          uploadedBy: userId,
          uploadedAt: new Date().toISOString(),
          type: type,
        },
      });

      await this.s3Client!.send(uploadCommand);

      // Generate public URL
      const fileUrl = `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${fileName}`;
      return fileUrl;
    } catch (error) {
      console.error('Error uploading file to S3:', error);
      throw new BadRequestException('Failed to upload file');
    }
  }

  // Delete file from S3
  async deleteFile(fileUrl: string): Promise<boolean> {
    try {
      this.ensureS3Configured();

      // Extract key from URL
      const key = this.extractKeyFromUrl(fileUrl);
      if (!key) {
        return false;
      }

      const deleteCommand = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      await this.s3Client!.send(deleteCommand);
      return true;
    } catch (error) {
      console.error('Error deleting file from S3:', error);
      return false;
    }
  }

  // Get presigned URL for temporary access
  async getPresignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
    try {
      this.ensureS3Configured();

      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const presignedUrl = await getSignedUrl(this.s3Client!, command, { expiresIn });
      return presignedUrl;
    } catch (error) {
      console.error('Error generating presigned URL:', error);
      throw new BadRequestException('Failed to generate presigned URL');
    }
  }

  // Get file info from S3
  async getFileInfo(fileUrl: string): Promise<any> {
    try {
      this.ensureS3Configured();

      const key = this.extractKeyFromUrl(fileUrl);
      if (!key) {
        return null;
      }

      // For public files, we can construct the info from the URL
      return {
        key,
        url: fileUrl,
        bucket: this.bucketName,
        region: this.region,
        type: key.split('/')[0], // profiles, posts, or public
        userId: key.split('/')[1],
      };
    } catch (error) {
      console.error('Error getting file info from S3:', error);
      return null;
    }
  }

  // Clean up old files from S3 (optional maintenance function)
  async cleanupOldFiles(daysOld: number = 30, type?: string): Promise<number> {
    // This would require listing objects and checking their last modified date
    // For now, we'll return 0 as S3 lifecycle policies are better for this
    console.log(`S3 cleanup would be handled by S3 lifecycle policies for files older than ${daysOld} days`);
    return 0;
  }

  // Helper method to extract S3 key from URL
  private extractKeyFromUrl(url: string): string | null {
    try {
      const urlObj = new URL(url);
      
      // Handle different S3 URL formats
      if (urlObj.hostname.includes('.s3.') || urlObj.hostname.includes('.s3-')) {
        return urlObj.pathname.substring(1); // Remove leading slash
      }
      
      return null;
    } catch {
      return null;
    }
  }

  // Helper method to generate optimized filename
  private generateFileName(userId: string, type: string, originalName: string, index?: number): string {
    const ext = originalName.split('.').pop()?.toLowerCase() || 'webp';
    const timestamp = Date.now();
    const uuid = uuidv4().substring(0, 8);
    const indexSuffix = index !== undefined ? `-${index}` : '';
    
    return `${type}/${userId}/${timestamp}-${uuid}${indexSuffix}.${ext}`;
  }

  // Helper method to validate AWS configuration
  async validateS3Configuration(): Promise<boolean> {
    try {
      this.ensureS3Configured();

      // Try to list objects to test credentials and bucket access
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: 'test-key-that-doesnt-exist',
      });

      await this.s3Client!.send(command);
      return true;
    } catch (error) {
      // If error is "NoSuchKey", it means we can access the bucket
      if (error.name === 'NoSuchKey') {
        return true;
      }
      console.error('S3 configuration validation failed:', error);
      return false;
    }
  }
}