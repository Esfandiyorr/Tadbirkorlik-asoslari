import type { SocialId } from '@/lib/site-contacts';

/* Ijtimoiy tarmoq belgilari — bir rangli, atrofidagi matn rangini oladi. */
const PATH: Record<SocialId, React.ReactNode> = {
  telegram: (
    <path
      fill="currentColor"
      d="M21.3 3.6 2.9 10.7c-1 .4-1 1.7.1 2l4.5 1.4 1.8 5.5c.3.9 1.4 1.1 2 .4l2.5-2.6 4.6 3.4c.8.6 1.9.1 2.1-.8L23.4 5c.2-1-.9-1.9-2.1-1.4ZM8.9 13.6l9-6.3c.3-.2.6.2.3.5l-7.3 7.1-.3 3.2-1.7-4.5Z"
    />
  ),
  instagram: (
    <g fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5.4" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" stroke="none" />
    </g>
  ),
  youtube: (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M22.5 7.3a2.8 2.8 0 0 0-2-2C18.8 4.8 12 4.8 12 4.8s-6.8 0-8.5.5a2.8 2.8 0 0 0-2 2A29 29 0 0 0 1 12a29 29 0 0 0 .5 4.7 2.8 2.8 0 0 0 2 2c1.7.5 8.5.5 8.5.5s6.8 0 8.5-.5a2.8 2.8 0 0 0 2-2A29 29 0 0 0 23 12a29 29 0 0 0-.5-4.7ZM9.8 15.2V8.8l5.7 3.2-5.7 3.2Z"
    />
  ),
  x: (
    <path
      fill="currentColor"
      d="M17.8 3h3.3l-7.2 8.2L22.3 21h-6.6l-5.2-6.1L4.6 21H1.3l7.7-8.8L.9 3h6.8l4.7 5.6L17.8 3Zm-1.2 16.1h1.8L6.7 4.8H4.8l11.8 14.3Z"
    />
  ),
  facebook: (
    <path
      fill="currentColor"
      d="M13.7 21.5v-8h2.7l.4-3.2h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.6V4a22 22 0 0 0-2.4-.1c-2.4 0-4.1 1.5-4.1 4.1v2.3H7.7v3.2h2.7v8h3.3Z"
    />
  ),
};
export function SocialIcon({ id, size = 22 }: { id: SocialId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PATH[id]}
    </svg>
  );
}
