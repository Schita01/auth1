import { ResetPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.resetTitle);

export default function Page() {
  return <ResetPage lang="ka" />;
}
