import { ForgotPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.forgotTitle);

export default function Page() {
  return <ForgotPage lang="ka" />;
}
