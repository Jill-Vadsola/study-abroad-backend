import { IsString, IsEnum, IsArray, IsOptional, IsUrl, MinLength } from 'class-validator';
import { ResourceCategory } from '../resource.schema';

export class ResourceSectionDto {
  @IsString()
  title: string;

  @IsString()
  content: string;

  @IsArray()
  @IsString({ each: true })
  tips: string[];
}

export class CreateResourceDto {
  @IsString()
  @MinLength(3)
  title: string;

  @IsEnum(ResourceCategory)
  category: ResourceCategory;

  @IsString()
  @MinLength(10)
  description: string;

  @IsString()
  @MinLength(20)
  overview: string;

  @IsArray()
  sections: ResourceSectionDto[];

  @IsArray()
  @IsString({ each: true })
  resources: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  authorName?: string;

  @IsString()
  readTime: string;

  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @IsOptional()
  @IsUrl()
  sourceUrl?: string;
}
