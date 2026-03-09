import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module';
import { ChatModule } from './modules/chat/chat.module';
import { PrismaService } from './common/prisma.service';
import jwtConfig from './config/jwt.config';
import databaseConfig from './config/database.config';
import arkConfig from './config/ark.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [jwtConfig, databaseConfig, arkConfig],
    }),
    AuthModule,
    ChatModule,
  ],
})
export class AppModule {}
