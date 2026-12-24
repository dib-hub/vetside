import { getRequestConfig } from "next-intl/server";
import messages from "../messages/en-US.json";

// shortcut: always English, although owners can save a language. Read it from the profile once a second messages file exists.
export default getRequestConfig(async () => ({ locale: "en-US", messages, timeZone: "UTC" }));
