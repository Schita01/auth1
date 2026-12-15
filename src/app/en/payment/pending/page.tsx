import { PendingPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("en", accountCopy.en.pendingTitle);

export default function Page() {
  return <PendingPage lang="en" />;
}
