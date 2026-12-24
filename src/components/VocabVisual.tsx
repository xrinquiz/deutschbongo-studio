import React from 'react';
import { VocabWord } from '../types/vocab';

interface VocabVisualProps {
  word: VocabWord;
  alt?: string;
  className?: string;
}

export const VocabVisual: React.FC<VocabVisualProps> = ({
  word,
  alt,
  className = 'h-full w-full object-cover',
}) => {
  if (word.sprite) {
    const { url, col, row, cols, rows } = word.sprite;
    const posX = cols > 1 ? (col / (cols - 1)) * 100 : 0;
    const posY = rows > 1 ? (row / (rows - 1)) * 100 : 0;
    return (
      <div
        role="img"
        aria-label={alt || word.word}
        className={`bg-no-repeat ${className}`}
        style={{
          backgroundImage: `url(${url})`,
          backgroundSize: `${cols * 100}% ${rows * 100}%`,
          backgroundPosition: `${posX}% ${posY}%`,
        }}
      />
    );
  }

  return (
    <img
      src={word.image}
      alt={alt || word.word}
      loading="lazy"
      className={className}
    />
  );
};
