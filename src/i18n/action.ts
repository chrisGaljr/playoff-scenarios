import { cookies } from "next/headers";
import { defaultLocale, hasLocale, LOCALE_COOKIE, type Locale } from "./config";

/**
 * The language inside a Server Action, where route params aren't available.
 * Forms send it as a hidden "lang" field; otherwise the language cookie is
 * used, which the proxy keeps in step with the page the user is on.
 */
export async function actionLocale(formData?: FormData): Promise<Locale> {
  const fromForm = formData?.get("lang");
  if (hasLocale(fromForm)) return fromForm;
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  return hasLocale(fromCookie) ? fromCookie : defaultLocale;
}
