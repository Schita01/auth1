import { RenewPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.renewTitle);

export default function Page() {
  return <RenewPage lang="ka" />;
}
