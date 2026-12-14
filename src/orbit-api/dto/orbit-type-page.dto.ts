import { ApiProperty } from '@nestjs/swagger';
import { OrbitTypeResponseDto } from './orbit-type-response.dto.js';

export class OrbitTypePageDto {
  @ApiProperty({ type: [OrbitTypeResponseDto] })
  data: OrbitTypeResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;
}
