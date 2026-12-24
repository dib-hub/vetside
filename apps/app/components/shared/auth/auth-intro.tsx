export function AuthIntro({
  title,
  body,
  headingRef,
}: {
  title: string;
  body: string;
  headingRef?: React.Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="flex flex-col gap-3">
      <h1 ref={headingRef} tabIndex={-1} className="font-display text-4xl text-balance outline-none">
        {title}
      </h1>
      <p className="text-pretty wrap-break-word text-muted-foreground">{body}</p>
    </div>
  );
}
