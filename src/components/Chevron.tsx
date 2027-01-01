/** The down arrow on dropdown menus and on buttons that open a section. */
export default function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 8" fill="none" className={`flex-shrink-0 ${className}`}>
      <path d="M1 1.5l5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
