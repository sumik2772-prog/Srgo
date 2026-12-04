import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { SrgoLogo } from './SrgoLogo';
import { getCopy } from '../i18n/translations';
import type { Language } from '../types';

interface WelcomeSplashProps {
  language: Language;
  onContinue: () => void;
}

export const WelcomeSplash: React.FC<WelcomeSplashProps> = ({ language, onContinue }) => {
  const t = getCopy(language);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onContinue();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [onContinue]);

  return (
    <div className="min-h-screen w-full bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 flex flex-col items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-lg w-full text-center flex flex-col items-center gap-6"
      >
        <SrgoLogo size="lg" />

        <div className="space-y-2">
          <h1
            className="font-display text-3xl md:text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
            style={{ textWrap: 'balance' }}
          >
            {t.welcomeHeadline}
          </h1>
          <p className="text-sm md:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {t.welcomeSub}
          </p>
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          <span>{t.enterApp}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </motion.div>
    </div>
  );
};
