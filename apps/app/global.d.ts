import type messages from "./messages/en-US.json";

// Makes a missing or misspelled message key a type error.
declare module "next-intl" {
  interface AppConfig {
    Locale: "en-US";
    Messages: typeof messages;
  }
}
