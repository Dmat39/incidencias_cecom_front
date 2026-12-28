/** Quién reporta: un vecino o el área del trabajador municipal. */
export default function OrigenBadge({ area }: { area?: string }) {
  return (
    <span className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${area
      ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
      : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}
    >
      {area ?? 'Vecino'}
    </span>
  );
}
