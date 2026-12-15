import { AccountPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.accountTitle);

export default function Page() {
  return <AccountPage lang="ka" />;
}
