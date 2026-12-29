import Link from "next/link";
import { NextStep } from "@/components/progress/NextStep";
import { HeroDemo } from "@/modules/dsa/sorting/HeroDemo";

const STAGES = [
  ["Learn", "Read the idea, a worked example, the cost, and the mistakes people make."],
  ["Explore", "Run the algorithm on your own data and predict each step."],
  ["Practice", "Answer graded questions, with hints and feedback on the exact mistake."],
  ["Review", "See what to fix, compare the options, and find your next step."],
] as const;

export default function HomePage() {
  return (
    <div className="space-y-12">
      <section className="grid items-center gap-8 lg:grid-cols-[5fr_6fr]">
        <div>
          <h1 className="text-4xl sm:text-5xl">See what the algorithm does to your data</h1>
          <p className="mt-5 max-w-prose text-lg text-muted">
            Type in your own values, step through every operation, and say what happens next before it does. Then practise,
            and find out exactly where a wrong answer went wrong.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/subjects/dsa/arrays" className="btn btn-primary">
              Start with arrays
            </Link>
            <Link href="/subjects/dsa" className="btn">
              See all topics
            </Link>
          </div>
        </div>
        <HeroDemo />
      </section>
      <NextStep />
      <section>
        <h2 className="text-2xl">How each topic is taught</h2>
        <ol className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {STAGES.map(([title, text], i) => (
            <li key={title} className="border-t-2 border-ink pt-3">
              <h3 className="text-lg">
                {i + 1}. {title}
              </h3>
              <p className="mt-1 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
