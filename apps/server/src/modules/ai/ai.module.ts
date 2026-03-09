import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ArkService } from './ark.service';
import arkConfig from '../../config/ark.config';

@Module({
  imports: [ConfigModule.forFeature(arkConfig)],
  providers: [ArkService],
  exports: [ArkService],
})
export class AiModule {}
