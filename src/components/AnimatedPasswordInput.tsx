import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import type { Language } from '../types';

interface AnimatedPasswordInputProps {
  value: string;
  onChange: (value: string) => void;
  showPassword?: boolean;
  onToggleShow?: () => void;
  placeholder?: string;
  minLength?: number;
  required?: boolean;
  autoFocus?: boolean;
  autoComplete?: string;
  language: Language;
  variant?: 'student' | 'admin';
  showStrength?: boolean;
  hasError?: boolean;
}

export const AnimatedPasswordInput: React.FC<AnimatedPasswordInputProps> = ({
  value,
  onChange,
  showPassword: showPasswordProp,
  onToggleShow: onToggleShowProp,
  placeholder,
  minLength,
  required = true,
  autoFocus = false,
  autoComplete,
  language,
  variant = 'student',
  showStrength = false,
  hasError = false,
}) => {
  const [internalShow, setInternalShow] = useState(false);
  const showPassword = showPasswordProp ?? internalShow;
  const onToggleShow = onToggleShowProp ?? (() => setInternalShow((s) => !s));
  const [focused, setFocused] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const strength = useMemo(() => {
    if (!value) {
      return { score: 0, label: '', colorClass: 'bg-slate-200 dark:bg-slate-700', textClass: 'text-[#64748B]' };
    }
    const minReq = minLength ?? 6;
    const hasMin = value.length >= minReq;
    const hasLong = value.length >= 9;
    const hasMix = /[a-zA-Z]/.test(value) && /\d/.test(value);
    const hasSpecialOrUpper = /[^a-zA-Z0-9]/.test(value) || (/[A-Z]/.test(value) && /[a-z]/.test(value));

    let score = 1;
    if (hasMin) score += 1;
    if (hasMin && (hasMix || hasLong)) score += 1;
    if (hasMin && hasMix && hasSpecialOrUpper) score += 1;

    if (score <= 1) {
      return {
        score: 1,
        label: language === 'bn' ? 'দুর্বল' : 'Weak',
        colorClass: 'bg-red-500',
        textClass: 'text-red-600 dark:text-red-400',
        hasMin,
        hasMix,
      };
    }
    if (score === 2) {
      return {
        score: 2,
        label: language === 'bn' ? 'মাঝারি' : 'Fair',
        colorClass: 'bg-amber-500',
        textClass: 'text-amber-600 dark:text-amber-400',
        hasMin,
        hasMix,
      };
    }
    if (score === 3) {
      return {
        score: 3,
        label: language === 'bn' ? 'ভালো' : 'Good',
        colorClass: 'bg-[#263B91] dark:bg-[#BFE8FF]',
        textClass: 'text-[#263B91] dark:text-[#BFE8FF]',
        hasMin,
        hasMix,
      };
    }
    return {
      score: 4,
      label: language === 'bn' ? 'শক্তিশালী' : 'Strong',
      colorClass: 'bg-emerald-600 dark:bg-emerald-400',
      textClass: 'text-emerald-700 dark:text-emerald-300',
      hasMin,
      hasMix,
    };
  }, [value, minLength, language]);

  const checkCaps = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const IconComp = variant === 'admin' ? Lock : KeyRound;

  return (
    <div className="space-y-1.5">
      <div
        className={`mt-1 flex items-center rounded-xl border bg-white/95 px-3.5 py-2 transition-all duration-200 dark:bg-slate-900/90 ${
          hasError
            ? 'border-red-500/60 ring-2 ring-red-500/15'
            : focused
              ? 'border-[#263B91] ring-3 ring-[#263B91]/12 dark:border-[#BFE8FF] dark:ring-[#BFE8FF]/18'
              : 'border-[#172554]/15 dark:border-white/15'
        }`}
      >
        <motion.span
          animate={{
            scale: focused ? 1.12 : 1,
            rotate: focused ? (showPassword ? 8 : -8) : 0,
          }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className={`mr-2.5 inline-flex shrink-0 transition-colors duration-200 ${
            focused ? 'text-[#263B91] dark:text-[#BFE8FF]' : 'text-[#64748B]'
          }`}
        >
          <IconComp className="h-4 w-4" />
        </motion.span>

        <input
          type={showPassword ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          autoFocus={autoFocus}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setCapsLockOn(false);
          }}
          onKeyUp={checkCaps}
          onKeyDown={checkCaps}
          placeholder={placeholder}
          className="w-full bg-transparent text-base text-[#172033] placeholder:text-[#94A3B8] focus:outline-none sm:text-sm dark:text-white"
        />

        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={onToggleShow}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#E7F5FF] hover:text-[#172554] dark:hover:bg-slate-800 dark:hover:text-[#BFE8FF]"
        >
          <AnimatePresence mode="wait" initial={false}>
            {showPassword ? (
              <motion.span
                key="eye-off"
                initial={{ opacity: 0, scale: 0.72, rotate: -10 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.72, rotate: 10 }}
                transition={{ duration: 0.14 }}
                className="inline-flex"
              >
                <EyeOff className="h-4 w-4" />
              </motion.span>
            ) : (
              <motion.span
                key="eye-on"
                initial={{ opacity: 0, scale: 0.72, rotate: 10 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.72, rotate: -10 }}
                transition={{ duration: 0.14 }}
                className="inline-flex"
              >
                <Eye className="h-4 w-4" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      <AnimatePresence>
        {capsLockOn && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="text-[11px] font-medium text-amber-700 dark:text-amber-300"
          >
            {language === 'bn' ? 'সতর্কতা: কীবোর্ডে Caps Lock চালু আছে' : 'Caps Lock is currently turned on'}
          </motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showStrength && value.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="space-y-1.5 pt-0.5"
          >
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((seg) => {
                const active = seg <= strength.score;
                return (
                  <div
                    key={seg}
                    className="h-1.5 overflow-hidden rounded-full bg-[#172554]/10 dark:bg-white/10"
                  >
                    <motion.div
                      initial={false}
                      animate={{
                        scaleX: active ? 1 : 0,
                        opacity: active ? 1 : 0.25,
                      }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full w-full origin-left rounded-full ${active ? strength.colorClass : ''}`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className={`font-semibold ${strength.textClass}`}>
                {language === 'bn' ? 'পাসওয়ার্ডের মান:' : 'Password strength:'} {strength.label}
              </span>
              <span className="inline-flex items-center gap-2 text-[#64748B] dark:text-slate-400">
                <span className={`inline-flex items-center gap-0.5 ${strength.hasMin ? 'text-emerald-700 dark:text-emerald-300 font-medium' : ''}`}>
                  {strength.hasMin && <Check className="h-3 w-3" />}
                  {language === 'bn' ? `${minLength ?? 6}+ অক্ষর` : `${minLength ?? 6}+ chars`}
                </span>
                <span aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-0.5 ${strength.hasMix ? 'text-emerald-700 dark:text-emerald-300 font-medium' : ''}`}>
                  {strength.hasMix && <Check className="h-3 w-3" />}
                  {language === 'bn' ? 'অক্ষর ও সংখ্যা' : 'Letters + numbers'}
                </span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
