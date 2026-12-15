import { VerifyPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.verifyTitle);

export default function Page() {
  return <VerifyPage lang="ka" />;
}
