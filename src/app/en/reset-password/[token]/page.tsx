import { ResetPage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("en", accountCopy.en.resetTitle);
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ token: "demo-reset" }, { token: "bad" }];
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ResetPage lang="en" token={token} />;
}
