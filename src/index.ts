import 'reflect-metadata';
import dotenv from 'dotenv';
dotenv.config();

import { AppDataSource, ensureDatabaseExists } from './data-source';
import { createApp } from './app';
import { seedCmsData } from './seeds/cms.seed';

const PORT = Number(process.env.PORT) || 8081;

async function bootstrap(): Promise<void> {
  await ensureDatabaseExists();
  await AppDataSource.initialize();
  await seedCmsData(AppDataSource);
  console.log('✔ Database connected & schema synchronized');

  const app = createApp();

  app.listen(PORT, () => {
    console.log(`✔ SolutionBridge backend running at http://localhost:${PORT}`);
    console.log(`  Admin dashboard: http://localhost:${PORT}/admin/messages`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
