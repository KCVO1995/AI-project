import { registerAs } from '@nestjs/config';

export default registerAs('ark', () => ({
  apiKey: process.env.ARK_API_KEY,
  baseUrl: process.env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3',
  model: process.env.ARK_MODEL || 'doubao-seed-2-0-lite-260215',
}));
