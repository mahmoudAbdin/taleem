import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccountService } from './account.service.js';
import { MeController } from './me.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [MeController],
  providers: [AccountService],
})
export class AccountModule {}
