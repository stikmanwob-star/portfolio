import { useState } from 'react';

export default function Cover({ src, alt = '', className = '', letter = 'J', loading = 'lazy' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`cover-fallback ${className}`} role="img" aria-label={alt}>
        <span className="cover-fallback__glow" />
        <span className="cover-fallback__letter">{letter}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      onError={() => setFailed(true)}
    />
  );
}
