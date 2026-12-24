import { Show, SignInButton } from "@clerk/nextjs";
import Link from "next/link";

type Props = { signedOut: string; signedIn: string; className: string };

/** Opens Clerk's sign-in, or leads members straight to the board. */
export function SignInCta({ signedOut, signedIn, className }: Props) {
  return (
    <>
      <Show when="signed-out">
        <SignInButton mode="modal" forceRedirectUrl="/tools" signUpForceRedirectUrl="/tools">
          <button type="button" className={className}>
            {signedOut}
          </button>
        </SignInButton>
      </Show>
      <Show when="signed-in">
        <Link href="/tools" className={className}>
          {signedIn}
        </Link>
      </Show>
    </>
  );
}
