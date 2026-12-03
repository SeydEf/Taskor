declare module "arabic-persian-reshaper" {
  export const PersianShaper: {
    convertArabic(text: string): string;
  };
  export const ArabicShaper: {
    convertArabic(text: string): string;
  };
}

declare module "bidi-js" {
  interface BidiInstance {
    getEmbeddingLevels(
      text: string,
      direction?: "ltr" | "rtl" | "auto"
    ): { paragraphs: { level: number }[] };
    getReorderedIndices(text: string, levels: unknown): number[];
  }
  export default function bidiFactory(): BidiInstance;
}
