import { Module } from '@nestjs/common';
import { CoursesModule } from '../courses/courses.module.js';
import { LearningController } from './learning.controller.js';
import { LearningService } from './learning.service.js';
import { PlayCountsController } from './play-counts.controller.js';
import { PlayCountsService } from './play-counts.service.js';

@Module({
  imports: [CoursesModule],
  controllers: [LearningController, PlayCountsController],
  providers: [LearningService, PlayCountsService],
})
export class LearningModule {}
