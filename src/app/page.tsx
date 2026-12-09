import Link from "next/link";

export default function Home() {
  return (
    <main className="p-4">
      <h1 className="text-xl font-semibold">Playoff scenarios</h1>
      <ul className="mt-2 list-disc pl-5">
        <li>
          <Link className="underline" href="/nfl">
            NFL standings calculator
          </Link>
        </li>
      </ul>
    </main>
  );
}
