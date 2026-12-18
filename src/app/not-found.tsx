import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-3xl">There is no page here</h1>
      <p className="mt-3 text-muted">The topic may not be ready yet, or the address may be mistyped.</p>
      <Link href="/subjects" className="btn btn-primary mt-6">
        Browse subjects
      </Link>
    </>
  );
}
