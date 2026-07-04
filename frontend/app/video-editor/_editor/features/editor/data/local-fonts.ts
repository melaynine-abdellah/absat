import { IFont } from "../interfaces/editor";

const CREATED = "2024-01-01T00:00:00.000Z";

const localFont = (
  id: string,
  family: string,
  fullName: string,
  postScriptName: string,
  style: string,
  url: string,
): IFont => ({
  id,
  family,
  fullName,
  postScriptName,
  preview: "",
  style,
  url,
  category: "platform",
  createdAt: CREATED,
  updatedAt: CREATED,
  userId: null,
});

/**
 * Platform fonts served locally from the Next.js public/fonts directory.
 * These appear at the top of the font picker as the "main" brand fonts.
 * Add more .ttf/.otf files to frontend/public/fonts and list them here.
 */
export const LOCAL_FONTS: IFont[] = [
  // ── Alakhbar ─────────────────────────────────────────────────────────────
  localFont("local-alakhbar-regular", "Alakhbar", "Alakhbar Regular", "Alakhbar-Regular", "Alakhbar-Regular", "/fonts/Alakhbar-Regular.ttf"),
  localFont("local-alakhbar-bold",    "Alakhbar", "Alakhbar Bold",    "Alakhbar-Bold",    "Alakhbar-Bold",    "/fonts/Alakhbar-Bold.ttf"),
  localFont("local-alakhbar-heavy",   "Alakhbar", "Alakhbar Heavy",   "Alakhbar-Heavy",   "Alakhbar-Heavy",   "/fonts/Alakhbar-Heavy.ttf"),
  // ── Al Jazeera Arabic ────────────────────────────────────────────────────
  localFont("local-aljazeera-regular", "AlJazeeraArabic", "AlJazeeraArabic Regular", "AlJazeeraArabic-Regular", "AlJazeeraArabic-Regular", "/fonts/AlJazeeraArabic-Regular.ttf"),
  localFont("local-aljazeera-bold",    "AlJazeeraArabic", "AlJazeeraArabic Bold",    "AlJazeeraArabic-Bold",    "AlJazeeraArabic-Bold",    "/fonts/AlJazeeraArabic-Bold.ttf"),
];
