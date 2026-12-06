# Califnco AI Instagram Automation

## Workflow
1. **Scheduled Trigger**: Runs daily at 10:00 AM via n8n (`n8n-instagram-workflow.json`) or system cron.
2. **Product Selection**: Selects the next unposted product from the 54-product Califnco catalog with duplicate-day protection.
3. **AI Caption & Hashtags**: Calls Gemini (`GEMINI_API_KEY`) to generate a product-specific caption + 8 hashtags.
4. **Public Image Hosting**: Uses Cloudinary / verified public product image URLs.
5. **Instagram Graph API**: Publishes to Meta Instagram Business Account (`META_IG_USER_ID`, `META_ACCESS_TOKEN`).
6. **Execution Logging**: Writes status (`dry_run`, `published`, `failed`) to `automation/execution-logs.json`.

## Safety Gate
By default `DRY_RUN` is enabled (`DRY_RUN !== 'false'`), so running the script verifies product selection, AI caption generation, and logging without publishing publicly until you configure Meta credentials and approve live posting.
