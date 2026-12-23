import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module.js';
import { MediaQueueModule } from '../media/media-queue.js';
import { SubjectsModule } from '../subjects/subjects.module.js';
import { TeachersModule } from '../teachers/teachers.module.js';
import { CoursesController } from './courses.controller.js';
import { CoursesRepository } from './courses.repository.js';
import { CoursesService } from './courses.service.js';
import { LessonsService } from './lessons.service.js';
import { MyCoursesController } from './my-courses.controller.js';
import { MyLessonsController } from './my-lessons.controller.js';

@Module({
  imports: [FilesModule, MediaQueueModule, SubjectsModule, TeachersModule],
  controllers: [CoursesController, MyCoursesController, MyLessonsController],
  providers: [CoursesService, CoursesRepository, LessonsService],
  exports: [LessonsService],
})
export class CoursesModule {}
