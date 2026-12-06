import dotenv from 'dotenv';
import path from 'path';

// Load backend/api/.env first, then fallback to monorepo root .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

import { createApp } from './app';

const port = Number(process.env.PORT || 4000);
const app = createApp();

app.listen(port, '0.0.0.0', () => {
  const rzpConfigured = Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      !process.env.RAZORPAY_KEY_ID.includes('your_key')
  );
  console.log(`Califnco API server listening on http://localhost:${port} (Razorpay Test Mode configured: ${rzpConfigured})`);
});
