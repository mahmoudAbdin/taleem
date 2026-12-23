import { Body, Controller, Get, HttpCode, Ip, Post } from '@nestjs/common';
import { Authenticate, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AdminPolicy } from '../admin/admin.policy.js';
import { responseSchema } from '../common/openapi.js';
import {
  type PlayReport,
  playReportSchema,
  playSummarySchema,
} from './learning.schemas.js';
import { PlayCountsService } from './play-counts.service.js';

@ApiTags('Playback quality')
@Controller()
export class PlayCountsController {
  constructor(private readonly counts: PlayCountsService) {}

  @Post('play-reports')
  @Public()
  @HttpCode(204)
  @ApiOperation({
    summary: 'Report how a lesson started, once per lesson opened',
    description:
      'Only counted. Nothing about the person or the lesson is kept.',
  })
  @ApiResponse({ status: 204 })
  async report(
    @Body({ schema: playReportSchema }) body: PlayReport,
    @Ip() ip: string,
  ) {
    await this.counts.add(body, ip);
  }

  @Get('admin/play-reports')
  @Authenticate({ mfa: true })
  @Can(AdminPolicy, 'manage')
  @ApiOperation({ summary: 'How lessons started in the last 30 days' })
  @ApiResponse({ status: 200, schema: responseSchema(playSummarySchema) })
  @ApiResponse({ status: 403, description: 'Not an admin' })
  summary() {
    return this.counts.summary(30);
  }
}
