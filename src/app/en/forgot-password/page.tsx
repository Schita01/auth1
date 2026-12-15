import { ForgotPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("en", accountCopy.en.forgotTitle);

export default function Page() {
  return <ForgotPage lang="en" />;
}
