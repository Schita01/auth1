import { InviteQueryPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("en", accountCopy.en.inviteTitle);

export default function Page() {
  return <InviteQueryPage lang="en" />;
}
