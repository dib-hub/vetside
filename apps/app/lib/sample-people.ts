// shortcut: made-up people for the sign-in screen, delete this file when the sign-in service exists.
// Everyone has their own copy of the sample data, so what a co-owner changes does not reach the primary owner yet.
export const SAMPLE_PEOPLE = [
  { fullName: "Maya Torres", role: "owner", email: "maya@example.com", data: "full", area: "owner" },
  { fullName: "Sam Torres", role: "co_owner", email: "sam@example.com", data: "co-owner", area: "owner" },
  { fullName: "Priya N.", role: "sitter", email: "priya@example.com", data: "sitter", area: "owner" },
  { fullName: "Rowan Ellis", role: "platform_admin", email: "rowan@example.com", data: "full", area: "admin" },
] as const;

/** The invite a sitter opens. Staff invites have their own tokens in data/clinic/invites.json. */
export const HOUSEHOLD_INVITE = "demo-household";
export const [HOUSEHOLD_OWNER, , INVITED_SITTER] = SAMPLE_PEOPLE;
