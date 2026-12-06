import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { SEED_PRODUCTS } from '../backend/scripts/src/data/products';

interface ExecutionLog {
  date: string;
  productId: string;
  sku: string;
  caption: string;
  hashtags: string[];
  imageUrl: string;
  status: 'dry_run' | 'published' | 'failed';
  mediaId?: string;
  error?: string;
}

const LOG_FILE = path.resolve(__dirname, 'execution-logs.json');

function loadLogs(): ExecutionLog[] {
  if (!fs.existsSync(LOG_FILE)) return [];
  return JSON.parse(fs.readFileSync(LOG_FILE, 'utf8'));
}

function saveLogs(logs: ExecutionLog[]) {
  fs.writeFileSync(LOG_FILE, JSON.stringify(logs, null, 2));
}

async function generateCaptionWithAI(productName: string, description: string): Promise<{
  caption: string;
  hashtags: string[];
}> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Write a concise, engaging Instagram post caption (max 50 words) and 8 relevant hashtags for this water purifier product: "${productName}" — ${description}. Return JSON: {"caption":"...","hashtags":["#..."]}`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const json = await res.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed.caption && Array.isArray(parsed.hashtags)) {
        return parsed;
      }
    } catch {
      // Fallback below if Gemini quota/key fails
    }
  }

  return {
    caption: `Pure, mineral-rich hydration with ${productName}. Engineered by Califnco for safe drinking water every day.`,
    hashtags: [
      '#Califnco',
      '#WaterPurifier',
      '#PureWater',
      '#ROPurifier',
      '#HealthyLiving',
      '#CleanDrinkingWater',
      '#HomeAppliances',
      '#SafeWater',
    ],
  };
}

async function runDailyPost() {
  const today = new Date().toISOString().slice(0, 10);
  const logs = loadLogs();

  // Duplicate posting protection for the same day
  if (logs.some((l) => l.date === today && (l.status === 'published' || l.status === 'dry_run'))) {
    console.log(`Post already processed for ${today}. Skipping duplicate.`);
    return;
  }

  const postedIds = new Set(logs.map((l) => l.productId));
  const nextProduct = SEED_PRODUCTS.find((p) => !postedIds.has(p.id)) || SEED_PRODUCTS[0];

  const { caption, hashtags } = await generateCaptionWithAI(nextProduct.name, nextProduct.description);
  const fullCaption = `${caption}\n\n${hashtags.join(' ')}`;

  // Safety gate: NEVER publish publicly unless DRY_RUN=false AND Meta credentials are present
  const dryRun = process.env.DRY_RUN !== 'false';
  const igUserId = process.env.META_IG_USER_ID;
  const accessToken = process.env.META_ACCESS_TOKEN;

  if (dryRun || !igUserId || !accessToken) {
    logs.push({
      date: today,
      productId: nextProduct.id,
      sku: nextProduct.sku,
      caption: fullCaption,
      hashtags,
      imageUrl: nextProduct.imageUrl,
      status: 'dry_run',
      error: dryRun
        ? 'DRY_RUN enabled: awaiting user approval before public Instagram publishing.'
        : 'Missing META_IG_USER_ID or META_ACCESS_TOKEN.',
    });
    saveLogs(logs);
    console.log(`Dry-run log recorded for ${nextProduct.sku} (${today}).`);
    return;
  }

  try {
    // Step 1: Create IG Media Container
    const createRes = await fetch(`https://graph.facebook.com/v20.0/${igUserId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: nextProduct.imageUrl,
        caption: fullCaption,
        access_token: accessToken,
      }),
    });
    const createJson = await createRes.json();
    if (!createRes.ok || !createJson.id) {
      throw new Error(createJson?.error?.message || 'Failed to create Instagram media container');
    }

    // Step 2: Publish IG Media Container
    const pubRes = await fetch(`https://graph.facebook.com/v20.0/${igUserId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: createJson.id,
        access_token: accessToken,
      }),
    });
    const pubJson = await pubRes.json();
    if (!pubRes.ok || !pubJson.id) {
      throw new Error(pubJson?.error?.message || 'Failed to publish Instagram post');
    }

    logs.push({
      date: today,
      productId: nextProduct.id,
      sku: nextProduct.sku,
      caption: fullCaption,
      hashtags,
      imageUrl: nextProduct.imageUrl,
      status: 'published',
      mediaId: pubJson.id,
    });
    saveLogs(logs);
    console.log(`Published Instagram post ${pubJson.id} for ${nextProduct.sku}.`);
  } catch (err) {
    logs.push({
      date: today,
      productId: nextProduct.id,
      sku: nextProduct.sku,
      caption: fullCaption,
      hashtags,
      imageUrl: nextProduct.imageUrl,
      status: 'failed',
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    saveLogs(logs);
    process.exitCode = 1;
  }
}

runDailyPost();
