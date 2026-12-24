export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`text-sm ${className}`}>
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-8 gap-y-2 px-5 py-8 sm:px-8">
        <p>LendLoop, a tool board for neighbors.</p>
        <p>Names and emails are never shown to visitors.</p>
      </div>
    </footer>
  );
}
