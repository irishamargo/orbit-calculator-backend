import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class OrbitTypeResponseDto {
  @Expose()
  @ApiProperty()
  id: number;

  @Expose()
  @ApiProperty()
  name: string;

  @Expose()
  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @Expose()
  @ApiProperty({ type: Number, nullable: true })
  height: number | null;

  @Expose()
  @ApiProperty({ type: Number, nullable: true })
  inclination: number | null;

  @Expose()
  @ApiProperty()
  image: string;

  @Expose()
  @ApiProperty()
  video: string;

  @Expose()
  @ApiProperty()
  status: string;

  @Expose()
  @ApiProperty()
  creatorId: number;

  @Expose()
  @ApiProperty()
  createdAt: Date;

  @Expose()
  @ApiProperty({ type: Date, nullable: true })
  formedAt: Date | null;

  @Expose()
  @ApiProperty({ enum: [0, 1] })
  isCreator: 0 | 1;

  @Expose()
  @ApiProperty()
  likeCount: number;

  @Expose()
  @ApiProperty({ enum: [0, 1] })
  isLiked: 0 | 1;
}
