import { InvitePage } from "@/components/account/pages";
import { accountMetadata } from "@/lib/account/meta";
import { accountCopy } from "@/content/account";

export const metadata = accountMetadata("ka", accountCopy.ka.inviteTitle);
export const dynamicParams = false;

export function generateStaticParams() {
  return [
    { token: "demo-invite" },
    { token: "expired-invite" },
    { token: "blocked-invite" },
    { token: "complimentary-invite" },
    { token: "complimentary-lifetime" },
    { token: "prepaid-invite" },
    { token: "ppa-invite" },
    { token: "used-invite" },
  ];
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <InvitePage lang="ka" token={token} />;
}
