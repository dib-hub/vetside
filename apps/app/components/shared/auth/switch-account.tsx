import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/actions/auth/sign-in";

export function SwitchAccount() {
  const t = useTranslations("auth");
  return (
    <form action={signOut}>
      <Button type="submit" variant="outline" className="w-full">
        {t("switchAccount")}
      </Button>
    </form>
  );
}
