import { ResetPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("en", accountCopy.en.resetTitle);

export default function Page() {
  return <ResetPage lang="en" />;
}
