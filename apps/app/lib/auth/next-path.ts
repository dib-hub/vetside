export const PATH_HEADER = "x-path";

/** Only a page inside the person's own area. Anything else, such as another website, is ignored. */
export const isInside = (path: string, home: string) => path === home || path.startsWith(`${home}/`) || path.startsWith(`${home}?`);
