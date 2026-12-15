import { VerifyPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("en", accountCopy.en.verifyTitle);

export default function Page() {
  return <VerifyPage lang="en" />;
}
