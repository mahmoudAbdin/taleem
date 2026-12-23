import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';

/**
 * Liveness check for Docker, load balancers and uptime monitors.
 * Served at /health: outside the /api prefix and not versioned.
 */
@ApiTags('health')
@Public()
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  @Get()
  @ApiOkResponse({
    description: 'The API is up',
    schema: { example: { status: 'ok' } },
  })
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
