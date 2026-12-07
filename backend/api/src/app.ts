import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ordersRouter } from './routes/orders';
import { adminRouter } from './routes/admin';
import { paymentsRouter } from './routes/payments';
import { addressesRouter } from './routes/addresses';

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CORS_ORIGIN || '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.includes('*') ? true : allowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'califnco-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/orders', ordersRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/addresses', addressesRouter);
  app.use('/api/admin', adminRouter);

  return app;
}
