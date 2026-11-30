import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PackagesModule } from '../packages/packages.module';
import { GistClientService } from './gist-client.service';
import { AdvertisingAccountPoolService } from './advertising-account-pool.service';
import { PersonaGeneratorService } from './persona-generator.service';
import { AutonomousAdvertisingService } from './autonomous-advertising.service';
import { AdvertisingController } from './advertising.controller';

@Module({
  imports: [DatabaseModule, PackagesModule],
  controllers: [AdvertisingController],
  providers: [
    GistClientService,
    AdvertisingAccountPoolService,
    PersonaGeneratorService,
    AutonomousAdvertisingService,
  ],
  exports: [
    GistClientService,
    AdvertisingAccountPoolService,
    AutonomousAdvertisingService,
  ],
})
export class AdvertisingModule {}
