import fs from 'node:fs';
import path from 'node:path';
import type { DbUser } from './db.ts';

/**
 * Sends a Telegram notification to configured admin chat ID(s)
 * when a new player completes sign-up and awaits approval.
 */
export async function notifyAdminNewPlayer(user: DbUser): Promise<void> {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      try {
        process.loadEnvFile(envPath);
      } catch {
        // ignore
      }
    }
  }

  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatIds = (process.env.TELEGRAM_CHAT_ID || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  if (!token || chatIds.length === 0) {
    return;
  }

  const appUrl = (process.env.APP_URL || '').trim();
  const lines = [
    '⚽ New Player Waiting for Approval',
    '',
    `👤 Name: ${user.display_name}`,
    user.email ? `📧 Email: ${user.email}` : null,
    user.phone ? `📱 Phone: ${user.phone}` : null,
    '',
    appUrl
      ? `👉 Open Admin Console: ${appUrl}`
      : '👉 Open Admin → Users & Approvals to approve.',
  ].filter(Boolean);

  const text = lines.join('\n');

  await Promise.allSettled(
    chatIds.map(async (chatId) => {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
          }),
        }
      );
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        console.warn(
          `Telegram notification failed for chat ${chatId}: ${res.status} ${body}`
        );
      }
    })
  );
}
