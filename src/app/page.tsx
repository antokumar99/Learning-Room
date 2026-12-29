import Link from "next/link";
import { NextStep } from "@/components/progress/NextStep";
import { HeroDemo } from "@/modules/dsa/sorting/HeroDemo";

export default function HomePage() {
  return (
    <div className="space-y-12">
      <section className="grid items-center gap-8 lg:grid-cols-[5fr_6fr]">
        <div>
          <h1 className="text-4xl sm:text-5xl">See what the algorithm does to your data</h1>
          <p className="mt-5 max-w-prose text-lg text-muted">
            Type in an array, step through every comparison, and say what happens next before it does. Then practise,
            and find out exactly where a wrong answer went wrong.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/subjects/dsa/sorting" className="btn btn-primary">
              Open the sorting room
            </Link>
            <Link href="/subjects/dsa/searching" className="btn">
              Open the search room
            </Link>
          </div>
        </div>
        <HeroDemo />
      </section>
      <NextStep />
    </div>
  );
}
