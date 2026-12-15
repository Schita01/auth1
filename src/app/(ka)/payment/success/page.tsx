import { SuccessPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.successTitle);

export default function Page() {
  return <SuccessPage lang="ka" />;
}
