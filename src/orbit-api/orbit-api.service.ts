import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { LessThanOrEqual, Repository } from 'typeorm';

import { OrbitTypeLike } from '../orbit-type/entities/orbit-type-like.entity.js';
import { OrbitTypeEntity } from '../orbit-type/entities/orbit-type.entity.js';
import { OrbitUser } from '../orbit-type/entities/orbit-user.entity.js';
import {
  DEFAULT_ORBIT_IMAGE,
  DEFAULT_ORBIT_VIDEO,
  MAX_ORBIT_TYPE_HEIGHT,
} from '../orbit-type/orbit-type.service.js';
import { CreateOrbitTypeDto } from './dto/create-orbit-type.dto.js';
import { LikeOrbitTypeDto } from './dto/like-orbit-type.dto.js';
import {
  OrbitTypeFeedQueryDto,
  OrbitTypeListQueryDto,
} from './dto/orbit-type-feed-query.dto.js';
import { OrbitTypeResponseDto } from './dto/orbit-type-response.dto.js';
import { OrbitTypePageDto } from './dto/orbit-type-page.dto.js';
import { PublishOrbitTypeDto } from './dto/publish-orbit-type.dto.js';
import { OrbitMediaStorageService } from './minio.service.js';
import { OrbitSessionService } from './orbit-session.service.js';

const ORBIT_FEED_SIZE = 100;

type OrbitFeed = {
  position: number;
  orbitIds: number[];
};

@Injectable()
export class OrbitApiService {
  constructor(
    @InjectRepository(OrbitTypeEntity)
    private readonly orbitTypes: Repository<OrbitTypeEntity>,
    @InjectRepository(OrbitTypeLike)
    private readonly likes: Repository<OrbitTypeLike>,
    @InjectRepository(OrbitUser)
    private readonly users: Repository<OrbitUser>,
    private readonly mediaStorage: OrbitMediaStorageService,
    private readonly sessions: OrbitSessionService,
  ) {}

  async getPublishedList(
    query: OrbitTypeListQueryDto,
    currentUserId?: number,
  ): Promise<OrbitTypePageDto> {
    const maxHeight = query.maxHeight ?? MAX_ORBIT_TYPE_HEIGHT;
    const { page, limit } = query;
    const [orbitTypes, total] = await this.orbitTypes.findAndCount({
      where: { status: 'Опубликован', height: LessThanOrEqual(maxHeight) },
      relations: { likes: true },
      relationLoadStrategy: 'query',
      order: { height: 'ASC', id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const data = await Promise.all(
      orbitTypes.map((orbitType) => this.toResponse(orbitType, currentUserId)),
    );
    return { data, total, page, limit };
  }

  async getFeed(
    query: OrbitTypeFeedQueryDto,
    feedSessionId: string,
    currentUserId?: number,
  ) {
    const sessionOrbit = await this.getSessionOrbit(
      feedSessionId,
      query.next ? query.id : undefined,
    );
    const orbitType =
      query.id !== undefined && !query.next
        ? await this.findPublishedOrbit(query.id)
        : sessionOrbit;
    if (!orbitType)
      throw new NotFoundException('Опубликованный тип орбиты не найден');
    return this.toResponse(orbitType, currentUserId);
  }

  async getDraft(currentUserId: number) {
    const draft = await this.orbitTypes.findOne({
      where: { status: 'Черновик', creatorId: currentUserId },
      relations: { likes: true },
    });
    if (!draft) throw new NotFoundException('Черновик не найден');
    return this.toResponse(draft, currentUserId);
  }

  async createDraft(
    input: CreateOrbitTypeDto,
    creatorId: number,
    files: {
      image?: Express.Multer.File[];
      video?: Express.Multer.File[];
    } = {},
  ) {
    const creator = await this.users.findOne({ where: { id: creatorId } });
    if (!creator) throw new NotFoundException('Текущий пользователь не найден');

    let draft = await this.orbitTypes.findOne({
      where: { status: 'Черновик', creatorId },
    });

    if (!draft) {
      draft = await this.orbitTypes.save(
        this.orbitTypes.create({
          name: input.name.trim(),
          creatorId,
          status: 'Черновик',
          image: DEFAULT_ORBIT_IMAGE,
          video: DEFAULT_ORBIT_VIDEO,
          formedAt: null,
        }),
      );
    }

    const image = files.image?.[0];
    const video = files.video?.[0];
    if (image)
      draft.image = await this.mediaStorage.uploadOrbitMedia(
        image,
        draft.id,
        'image',
      );
    if (video)
      draft.video = await this.mediaStorage.uploadOrbitMedia(
        video,
        draft.id,
        'video',
      );
    if (image || video) draft = await this.orbitTypes.save(draft);

    return this.toResponse(await this.getById(draft.id), creatorId);
  }

  async publishDraft(input: PublishOrbitTypeDto, creatorId: number) {
    const draft = await this.orbitTypes.findOne({
      where: { status: 'Черновик', creatorId },
    });
    if (!draft) throw new NotFoundException('Черновик не найден');

    const description = input.description.trim();
    if (!description)
      throw new BadRequestException('Описание не может быть пустым');

    draft.description = description;
    draft.height = input.height;
    draft.inclination = input.inclination;
    draft.status = 'Опубликован';
    draft.formedAt = new Date();

    return this.toResponse(await this.orbitTypes.save(draft), creatorId);
  }

  async deletePublished(id: number, creatorId: number) {
    this.validateId(id);
    const orbitType = await this.orbitTypes.findOne({
      where: { id, creatorId, status: 'Опубликован' },
    });
    if (!orbitType)
      throw new NotFoundException('Опубликованный тип орбиты не найден');

    orbitType.status = 'Удален';
    await this.orbitTypes.save(orbitType);
    return { id, status: 'Удален' };
  }

  async setLike(id: number, input: LikeOrbitTypeDto, userId: number) {
    this.validateId(id);
    const orbitType = await this.orbitTypes.findOne({
      where: { id, status: 'Опубликован' },
    });
    if (!orbitType)
      throw new NotFoundException('Опубликованный тип орбиты не найден');

    const existingLike = await this.likes.findOne({
      where: { userId, orbitTypeId: id },
    });
    if (input.liked === 1 && !existingLike) {
      await this.likes.save(this.likes.create({ userId, orbitTypeId: id }));
    }
    if (input.liked === 0 && existingLike) {
      await this.likes.remove(existingLike);
    }

    const updated = await this.getById(id);
    return {
      id,
      liked: input.liked,
      likeCount: updated.likes?.length ?? 0,
    };
  }

  private findPublishedOrbit(id: number) {
    return this.orbitTypes.findOne({
      where: { id, status: 'Опубликован' },
      relations: { likes: true },
    });
  }

  private async getSessionOrbit(feedSessionId: string, lastSeenId?: number) {
    for (;;) {
      const previous = await this.sessions.getOrbitFeed(feedSessionId);
      const feed: OrbitFeed = previous
        ? JSON.parse(previous)
        : { position: 0, orbitIds: [] };
      // Repeated or concurrent requests for the same card advance at most once.
      if (
        lastSeenId !== undefined &&
        feed.orbitIds[feed.position] === lastSeenId
      ) {
        feed.position++;
      }

      while (feed.position < feed.orbitIds.length) {
        const orbit = await this.findPublishedOrbit(
          feed.orbitIds[feed.position],
        );
        if (orbit) {
          const next = JSON.stringify(feed);
          if (
            next === previous ||
            (await this.sessions.replaceOrbitFeed(
              feedSessionId,
              previous,
              next,
            ))
          ) {
            return orbit;
          }
          break;
        }
        feed.position++;
      }
      if (feed.position < feed.orbitIds.length) continue;

      const sample = this.orbitTypes
        .createQueryBuilder('orbit')
        .select('orbit.id', 'id')
        .where('orbit.status = :status', { status: 'Опубликован' })
        .orderBy('RANDOM()')
        .limit(ORBIT_FEED_SIZE);
      if (feed.orbitIds.length) {
        sample.addSelect('orbit.id IN (:...previousIds)', 'in_previous_batch');
        sample.setParameter('previousIds', feed.orbitIds);
        sample.orderBy('in_previous_batch', 'ASC').addOrderBy('RANDOM()');
      }
      const rows = await sample.getRawMany<{ id: number }>();
      if (!rows.length) return null;
      const next = JSON.stringify({
        position: 0,
        orbitIds: rows.map(({ id }) => id),
      });
      if (await this.sessions.replaceOrbitFeed(feedSessionId, previous, next)) {
        lastSeenId = undefined;
      }
    }
  }

  private async getById(id: number) {
    const orbitType = await this.orbitTypes.findOne({
      where: { id },
      relations: { likes: true },
    });
    if (!orbitType) throw new NotFoundException('Тип орбиты не найден');
    return orbitType;
  }

  private async toResponse(orbitType: OrbitTypeEntity, currentUserId?: number) {
    const [image, video] = await Promise.all([
      this.mediaStorage.getMediaUrl(orbitType.image, DEFAULT_ORBIT_IMAGE),
      this.mediaStorage.getMediaUrl(orbitType.video, DEFAULT_ORBIT_VIDEO),
    ]);

    return plainToInstance(
      OrbitTypeResponseDto,
      {
        id: orbitType.id,
        name: orbitType.name,
        description: orbitType.description,
        height: orbitType.height,
        inclination: orbitType.inclination,
        image,
        video,
        status: orbitType.status,
        creatorId: orbitType.creatorId,
        createdAt: orbitType.createdAt,
        formedAt: orbitType.formedAt,
        isCreator:
          currentUserId !== undefined && orbitType.creatorId === currentUserId
            ? 1
            : 0,
        likeCount: orbitType.likes?.length ?? 0,
        isLiked:
          currentUserId !== undefined &&
          orbitType.likes?.some((like) => like.userId === currentUserId)
            ? 1
            : 0,
      },
      { excludeExtraneousValues: true },
    );
  }

  private validateId(id: number) {
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new BadRequestException('Некорректный идентификатор');
    }
  }
}
