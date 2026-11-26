export function FormError({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="border-l-4 border-bad pl-4 font-semibold text-bad">
      {children}
    </p>
  );
}
