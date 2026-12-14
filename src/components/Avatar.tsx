interface AvatarProps {
  url: string | null
  name: string | null
  size?: 'sm' | 'md' | 'lg'
}

const sizes = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-12 h-12 text-base',
  lg: 'w-24 h-24 text-2xl',
}

export function Avatar({ url, name, size = 'md' }: AvatarProps) {
  const initials = (name || '?')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  if (url) {
    return (
      <img
        src={url}
        alt={name || 'avatar'}
        className={`${sizes[size]} rounded-full object-cover border-2 border-white shadow-sm`}
      />
    );
  }

  return (
    <div
      className={`${sizes[size]} rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold border-2 border-white shadow-sm`}
    >
      {initials}
    </div>
  );
}