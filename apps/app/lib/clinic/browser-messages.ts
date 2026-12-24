import { getMessages } from "next-intl/server";

/** The text the clinic console and sign-in send to the browser: everything but the owner app's and admin's. */
export async function clinicMessages() {
  const messages: Partial<Awaited<ReturnType<typeof getMessages>>> = { ...(await getMessages()) };
  delete messages.shared;
  delete messages.owner;
  delete messages.admin;
  return messages;
}
