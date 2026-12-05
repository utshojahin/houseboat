import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { AutomationController } from './automation.controller';
import { AutomationService } from './automation.service';
import { HttpN8nWebhookClient, N8N_CLIENT } from './n8n-webhook.client';

@Module({
  imports: [AiModule],
  controllers: [AutomationController],
  providers: [
    AutomationService,
    HttpN8nWebhookClient,
    {
      provide: N8N_CLIENT,
      useExisting: HttpN8nWebhookClient,
    },
  ],
  exports: [AutomationService],
})
export class AutomationModule {}
