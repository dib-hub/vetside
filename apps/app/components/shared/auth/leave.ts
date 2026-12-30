import { signOut } from "@/lib/actions/auth/sign-in";
import { forgetSession } from "./watch-session";

/** Signs out with a full page load. A normal move keeps visited pages in memory, so the next person could see what this one typed. */
export async function leave() {
  await signOut();
  forgetSession();
  location.replace("/sign-in");
}
