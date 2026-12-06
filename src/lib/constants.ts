export const YOUTUBE_TRENDING_URL = "https://www.googleapis.com/youtube/v3/videos";
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
export const APP_NAME = "Auto Video Pilot";
export const DEFAULT_WORKSPACE = "default";

export function capabilities() {
  return {
    youtubeData: Boolean(process.env.YOUTUBE_API_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY),
    youtubeOAuth: Boolean(process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET),
    whatsappCloud: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    hyvDeepLink: true,
  };
}
