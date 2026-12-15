import { LoginPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("en", accountCopy.en.loginTitle);

export default function Page() {
  return <LoginPage lang="en" />;
}
