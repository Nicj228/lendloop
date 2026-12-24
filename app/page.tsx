import { preloadQuery } from "convex/nextjs";
import { connection } from "next/server";
import { HeroBoard } from "@/components/HeroBoard";
import { HowItWorks } from "@/components/HowItWorks";
import { Logo } from "@/components/Logo";
import { PublicBoard } from "@/components/PublicBoard";
import { SignInCta } from "@/components/SignInCta";
import { SiteFooter } from "@/components/SiteFooter";
import { api } from "@/convex/_generated/api";
import { toIsoDate } from "@/convex/lib/dates";
import { heroButton } from "@/lib/styles";

/** Renders the current list on the server; the browser then keeps it live. */
async function preloadBoard() {
  await connection(); // "Today" must be the day of the request, not of the build.
  return await preloadQuery(api.tools.listPublic, { today: toIsoDate(Date.now()) });
}

export default async function HomePage() {
  const preloaded = await preloadBoard();

  return (
    <>
      <div className="on-board pegboard">
        <div className="mx-auto max-w-6xl px-5 pb-20 sm:px-8 sm:pb-24">
          <header className="flex items-center justify-between py-5">
            <Logo href="/" />
            <SignInCta
              signedOut="Sign in"
              signedIn="Open the board"
              className="min-h-11 cursor-pointer content-center rounded-lg px-4 font-semibold text-on-board ring-1 ring-on-board/50 ring-inset hover:bg-board-deep"
            />
          </header>
          <main>
            <section className="grid items-center gap-x-10 gap-y-12 pt-10 pb-20 lg:grid-cols-[1.35fr_1fr] lg:pt-16 lg:pb-28">
              <div>
                <h1 className="text-[2.75rem] leading-[1.03] font-extrabold tracking-[-0.03em] text-on-board sm:text-[3.35rem] lg:text-5xl xl:text-[3.35rem]">
                  <span className="block">Borrow what you need.</span>{" "}
                  <span className="block">Lend what you don’t.</span>
                </h1>
                <p className="mt-6 mb-9 max-w-xl text-xl leading-relaxed text-on-board">
                  The drill you need on Saturday is already on your street. LendLoop is where
                  neighbors share tools, agree on the days, and get them back on time.
                </p>
                <SignInCta
                  signedOut="Sign in to lend or borrow"
                  signedIn="Go to the tool board"
                  className={heroButton}
                />
              </div>
              <div className="hidden sm:block">
                <HeroBoard />
              </div>
            </section>
            <PublicBoard preloaded={preloaded} />
          </main>
        </div>
      </div>
      <HowItWorks />
      <div className="on-board bg-board">
        <section className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-10 gap-y-7 px-5 py-16 sm:px-8 sm:py-20">
          <h2 className="max-w-xl text-3xl leading-tight font-extrabold tracking-tight text-on-board sm:text-4xl">
            What is sitting in your garage that a neighbor needs this weekend?
          </h2>
          <SignInCta
            signedOut="Sign in to lend or borrow"
            signedIn="Go to the tool board"
            className={heroButton}
          />
        </section>
        <SiteFooter className="bg-board-deep text-on-board-muted" />
      </div>
    </>
  );
}
