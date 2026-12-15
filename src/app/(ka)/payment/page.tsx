import { PaymentPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.paymentTitle);

export default function Page() {
  return <PaymentPage lang="ka" />;
}
