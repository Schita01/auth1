import { PendingPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.pendingTitle);

export default function Page() {
  return <PendingPage lang="ka" />;
}
