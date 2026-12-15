import { RegisterPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("en", accountCopy.en.registerTitle);

export default function Page() {
  return <RegisterPage lang="en" />;
}
