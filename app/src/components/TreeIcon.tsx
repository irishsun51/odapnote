export default function TreeIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g fill="none">
        <path d="M8 12 H12" />
        <path d="M12 6 V18" />
        <path d="M12 6 H15.5" />
        <path d="M12 12 H15.5" />
        <path d="M12 18 H15.5" />
      </g>
      <circle cx="5" cy="12" r="3" stroke="none" />
      <circle cx="18" cy="6" r="2.3" stroke="none" />
      <circle cx="18" cy="12" r="2.3" stroke="none" />
      <circle cx="18" cy="18" r="2.3" stroke="none" />
    </svg>
  )
}
