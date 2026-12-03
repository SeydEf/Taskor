const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/**
 * Normalizes Persian/Arabic digits to ASCII 0-9 and Arabic Yeh/Kaf to Persian.
 */
export function normalizePersianInput(input: string): string {
  let result = input.replace(/ي/g, "ی").replace(/ك/g, "ک");
  for (let i = 0; i < 10; i++) {
    result = result
      .replaceAll(PERSIAN_DIGITS[i], String(i))
      .replaceAll(ARABIC_DIGITS[i], String(i));
  }
  return result.trim();
}

export function toPersianDigits(value: string | number | bigint): string {
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatToman(amount: bigint | number): string {
  const num = typeof amount === "bigint" ? amount : Math.trunc(amount);
  const formatted = new Intl.NumberFormat("fa-IR").format(num);
  return `${formatted} تومان`;
}

export function parseNormalizedInt(raw: string): number | null {
  const cleaned = normalizePersianInput(raw).replace(/[,٬\s]/g, "");
  if (!/^-?\d+$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
