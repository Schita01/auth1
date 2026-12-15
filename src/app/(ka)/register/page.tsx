import { RegisterPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.registerTitle);

export default function Page() {
  return <RegisterPage lang="ka" />;
}
