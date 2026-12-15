import { ChangePasswordPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.changePasswordTitle);

export default function Page() {
  return <ChangePasswordPage lang="ka" />;
}