import { notFound } from "next/navigation";

/** Any address the console does not know gets the console's own "not found" page. */
export default function UnknownPage() {
  notFound();
}
