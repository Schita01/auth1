import { VerifyPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("en", accountCopy.en.verifyTitle);
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ token: "demo-verify" }, { token: "bad" }];
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <VerifyPage lang="en" token={token} />;
}
