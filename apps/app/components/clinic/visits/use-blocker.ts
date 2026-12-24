import { useState } from "react";

/** Says why something cannot be done yet: only after someone tried, and only while it is still true. */
export function useBlocker(reason: string | null) {
  const [wasTried, setWasTried] = useState(false);
  if (wasTried && !reason) setWasTried(false);
  return { shown: wasTried ? reason : null, isBlocked: () => (setWasTried(true), reason !== null) };
}
