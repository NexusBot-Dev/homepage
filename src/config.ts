export const SITE_TITLE = 'Nexus Bot';
export const SITE_URL = 'https://trynexus.de';

// Bot Settings
export const DISCORD_APP_ID = '1510643364104765460';
export const DISCORD_INVITE_URL = `https://discord.com/oauth2/authorize?client_id=${DISCORD_APP_ID}`;
export const DASHBOARD_URL = 'https://dashboard.trynexus.de/';
// Nexus Premium: Server-Abo im Discord-Store
export const PREMIUM_SKU_ID = '1535637791466324080';
export const PREMIUM_STORE_URL = `https://discord.com/application-directory/${DISCORD_APP_ID}/store/${PREMIUM_SKU_ID}`;
// Monatspreis, angezeigt auf den Preiskarten und der Vergleichsseite
export const PREMIUM_PRICE = '$3.99';
export const DISCORD_SUPPORT_SERVER = 'https://discord.gg/YFCrvBb6t3';

// Brand Settings
export const BRAND_NAME = 'Nexus';

// Profile von Nexus, für Suchmaschinen (src/lib/seo.ts)
export const SOCIAL_LINKS = {
  discord: DISCORD_SUPPORT_SERVER,
  topgg: `https://top.gg/bot/${DISCORD_APP_ID}`,
};
