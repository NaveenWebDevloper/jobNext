import React from 'react';
import { m, useReducedMotion } from 'framer-motion';

interface PublicMotionItemProps {
  children: React.ReactNode;
  className?: string;
  index?: number;
}

export function PublicMotionItem({ children, className, index = 0 }: PublicMotionItemProps) {
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <m.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion ? 0 : 0.35,
        delay: reduceMotion ? 0 : Math.min(index * 0.055, 0.28),
        ease: 'easeOut',
      }}
      whileHover={reduceMotion ? undefined : { y: -3 }}
      whileTap={reduceMotion ? undefined : { scale: 0.985 }}
    >
      {children}
    </m.div>
  );
}

