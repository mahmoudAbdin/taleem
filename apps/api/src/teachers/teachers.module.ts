import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module.js';
import { SubjectsModule } from '../subjects/subjects.module.js';
import { AdminTeachersController } from './admin-teachers.controller.js';
import { IdDocumentsService } from './id-documents.service.js';
import { IdentityFilesController } from './identity-files.controller.js';
import { MyTeacherProfileController } from './my-teacher-profile.controller.js';
import { TeacherPolicy } from './teacher.policy.js';
import { TeachersController } from './teachers.controller.js';
import { TeachersRepository } from './teachers.repository.js';
import { TeachersService } from './teachers.service.js';

@Module({
  imports: [FilesModule, SubjectsModule],
  controllers: [
    TeachersController,
    MyTeacherProfileController,
    AdminTeachersController,
    IdentityFilesController,
  ],
  providers: [
    TeachersService,
    TeachersRepository,
    TeacherPolicy,
    IdDocumentsService,
  ],
  exports: [TeachersService, TeachersRepository, TeacherPolicy],
})
export class TeachersModule {}
