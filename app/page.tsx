import { Show, SignInButton } from "@clerk/nextjs";
import { preloadQuery } from "convex/nextjs";
import Link from "next/link";
import { connection } from "next/server";
import { PublicBoard } from "@/components/PublicBoard";
import { Wordmark } from "@/components/Wordmark";
import { api } from "@/convex/_generated/api";
import { toIsoDate } from "@/convex/lib/dates";

const callToAction =
  "inline-flex min-h-13 cursor-pointer items-center rounded-md bg-paint px-6 text-lg font-bold text-ink transition-colors hover:bg-[#ffd966]";

/** Renders the current list on the server; the browser then keeps it live. */
async function preloadBoard() {
  await connection(); // "Today" must be the day of the request, not of the build.
  return await preloadQuery(api.tools.listPublic, { today: toIsoDate(Date.now()) });
}

export default async function HomePage() {
  const preloaded = await preloadBoard();

  return (
    <div className="pegboard min-h-dvh">
      <div className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <header className="py-6 text-white">
          <Wordmark />
        </header>
        <main>
          <section className="max-w-4xl pt-10 pb-16 sm:pt-16 sm:pb-20">
            <h1 className="text-5xl leading-[1.02] font-extrabold tracking-tight text-white sm:text-7xl">
              <span className="block">Borrow what you need.</span>{" "}
              <span className="block">Lend what you don’t.</span>
            </h1>
            <p className="mt-6 mb-8 max-w-xl text-xl leading-relaxed text-white">
              LendLoop is a tool board for your neighborhood. Ask for the days you need, get a yes
              from the owner, and we remind everyone when it is time to bring things back.
            </p>
            <Show when="signed-out">
              <SignInButton mode="modal" forceRedirectUrl="/tools" signUpForceRedirectUrl="/tools">
                <button type="button" className={callToAction}>
                  Sign in to lend or borrow
                </button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <Link href="/tools" className={callToAction}>
                Go to the tool board
              </Link>
            </Show>
          </section>
          <section aria-labelledby="available">
            <h2 id="available" className="mb-8 text-3xl font-bold text-white">
              On the board today
            </h2>
            <PublicBoard preloaded={preloaded} />
          </section>
        </main>
      </div>
    </div>
  );
}
