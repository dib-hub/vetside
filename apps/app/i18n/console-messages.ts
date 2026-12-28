import { getMessages } from "next-intl/server";

const OTHER_AREAS = ["shared", "owner", "admin"];

/** The text the clinic console and sign-in need in the browser. The owner app and admin send their own. */
export const consoleMessages = async () =>
  Object.fromEntries(Object.entries(await getMessages()).filter(([area]) => !OTHER_AREAS.includes(area)));
