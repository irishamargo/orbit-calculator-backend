import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class PublishOrbitTypeDto {
  @ApiPropertyOptional({
    type: String,
    example: 'Орбита для наблюдения Земли',
    maxLength: 2000,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({
    type: Number,
    example: 550,
    minimum: 0,
    maximum: 40000,
    nullable: true,
  })
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(40000)
  height?: number | null;

  @ApiPropertyOptional({
    type: Number,
    example: 51.6,
    minimum: 0,
    maximum: 180,
    nullable: true,
  })
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(180)
  inclination?: number | null;
}
