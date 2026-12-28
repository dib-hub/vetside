import { getRequestConfig } from "next-intl/server";
import messages from "../messages/en-US.json";

// shortcut: one language, although owners can save one. Read the user's saved locale here when a second messages file exists.
export default getRequestConfig(async () => ({
  locale: "en-US",
  // Every visible time passes its own zone; UTC only stops the server's zone leaking in.
  timeZone: "UTC",
  messages,
}));
