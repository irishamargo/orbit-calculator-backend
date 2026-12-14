import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export const DEFAULT_ORBIT_PAGE_SIZE = 10;
export const MAX_ORBIT_PAGE_SIZE = 100;
const MAX_ORBIT_PAGE = 2147483647;

export class OrbitTypeFeedQueryDto {
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  next = false;
}

export class OrbitTypeListQueryDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 40000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(40000)
  maxHeight?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_ORBIT_PAGE, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ORBIT_PAGE)
  page = 1;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_ORBIT_PAGE_SIZE,
    default: DEFAULT_ORBIT_PAGE_SIZE,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ORBIT_PAGE_SIZE)
  limit = DEFAULT_ORBIT_PAGE_SIZE;
}
