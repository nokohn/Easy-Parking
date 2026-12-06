import React, { useState } from 'react';
import { Delete, Space } from 'lucide-react';
import { KeyboardSettings, TabBarColorId } from '../types';
import { LAO_CONSONANTS, LAO_DIGITS, TAB_BAR_COLORS } from '../utils/format';

interface CustomKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  config: KeyboardSettings;
}

const getTabColorHex = (id: TabBarColorId): string => {
  const found = TAB_BAR_COLORS.find((c) => c.id === id);
  return found ? found.hex : 'var(--accent)';
};

export const CustomKeyboard: React.FC<CustomKeyboardProps> = ({
  value,
  onChange,
  config,
}) => {
  const [activeTab, setActiveTab] = useState<'numbers' | 'letters'>('letters');
  const [pressedKey, setPressedKey] = useState<string | null>(null);

  const flashKey = (k: string) => {
    setPressedKey(k);
    window.setTimeout(() => {
      setPressedKey((prev) => (prev === k ? null : prev));
    }, 140);
  };

  const handleAppend = (char: string) => {
    flashKey(char);
    if (value.length >= 12) return;
    onChange(value + char);
  };

  const handleSpace = () => {
    flashKey('SPACE');
    if (value.length === 0 || value.endsWith(' ') || value.length >= 12) return;
    onChange(value + ' ');
  };

  const handleBackspace = () => {
    flashKey('BACK');
    if (value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    flashKey('CLR');
    onChange('');
  };

  const getKeyClasses = (keyId: string, isSpecial = false) => {
    const isPressed = pressedKey === keyId;
    const base =
      'min-h-[44px] rounded-xl font-bold text-base flex items-center justify-center select-none transition-transform duration-100 active:scale-95';

    if (isPressed) {
      return `${base} ring-2 ring-offset-1 ring-emerald-500 scale-95 bg-emerald-600 text-white`;
    }

    switch (config.keyStyle) {
      case 'soft-green':
        return `${base} ${
          isSpecial
            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 border border-emerald-200/80 dark:border-emerald-800/70 hover:bg-emerald-100'
        }`;
      case 'light-grey':
        return `${base} ${
          isSpecial
            ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-200'
        }`;
      case 'dark':
        return `${base} ${
          isSpecial
            ? 'bg-slate-950 text-slate-200 border border-slate-700'
            : 'bg-slate-800 text-white border border-slate-700 hover:bg-slate-700'
        }`;
      case 'filled-accent':
        return `${base} text-white shadow-xs ${
          isSpecial ? 'opacity-90' : 'opacity-100'
        }`;
      case 'outline-white':
      default:
        return `${base} ${
          isSpecial
            ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
            : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-[0_1px_0_rgba(15,23,42,0.06)] hover:bg-slate-50 dark:hover:bg-slate-800'
        }`;
    }
  };

  const getKeyInlineStyle = (keyId: string, isSpecial = false): React.CSSProperties | undefined => {
    if (pressedKey === keyId) return undefined;
    if (config.keyStyle === 'filled-accent') {
      return {
        backgroundColor: isSpecial ? 'var(--accent-hover)' : 'var(--accent)',
      };
    }
    return undefined;
  };

  const tabBarBg = getTabColorHex(config.tabBarColor);

  const renderNumberPad = (cols = 3) => (
    <div className={`grid ${cols === 5 ? 'grid-cols-5' : 'grid-cols-3'} gap-1.5`}>
      {LAO_DIGITS.map((digit) => (
        <button
          key={digit}
          type="button"
          onClick={() => handleAppend(digit)}
          style={getKeyInlineStyle(digit)}
          className={`${getKeyClasses(digit)} font-mono-num text-lg`}
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        onClick={handleSpace}
        style={getKeyInlineStyle('SPACE', true)}
        className={getKeyClasses('SPACE', true)}
        aria-label="ຍະຫວ່າງ"
      >
        <Space className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={handleBackspace}
        style={getKeyInlineStyle('BACK', true)}
        className={getKeyClasses('BACK', true)}
        aria-label="ລຶບ"
      >
        <Delete className="w-5 h-5" />
      </button>
    </div>
  );

  const renderLettersGrid = (cols = 7) => (
    <div className="space-y-1.5">
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {LAO_CONSONANTS.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => handleAppend(ch)}
            style={getKeyInlineStyle(ch)}
            className={getKeyClasses(ch)}
          >
            {ch}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={handleClear}
          style={getKeyInlineStyle('CLR', true)}
          className={`${getKeyClasses('CLR', true)} text-xs`}
        >
          ລ້າງ
        </button>
        <button
          type="button"
          onClick={handleSpace}
          style={getKeyInlineStyle('SPACE', true)}
          className={`${getKeyClasses('SPACE', true)} col-span-2 text-xs gap-1.5`}
        >
          <Space className="w-4 h-4" />
          ຍະຫວ່າງ
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          style={getKeyInlineStyle('BACK', true)}
          className={getKeyClasses('BACK', true)}
          aria-label="ລຶບ"
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-2">
      {/* Layout 1: Tabbed single keyboard (ຕົວເລກ / ຕົວອັກສອນ) */}
      {config.layout === 1 && (
        <div className="space-y-2">
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-xl text-white"
            style={{ backgroundColor: tabBarBg }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('numbers')}
              className={`min-h-[38px] rounded-lg text-sm font-semibold transition ${
                activeTab === 'numbers'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-white/90 hover:bg-white/10'
              }`}
            >
              ຕົວເລກ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('letters')}
              className={`min-h-[38px] rounded-lg text-sm font-semibold transition ${
                activeTab === 'letters'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-white/90 hover:bg-white/10'
              }`}
            >
              ຕົວອັກສອນ
            </button>
          </div>
          {activeTab === 'numbers' ? renderNumberPad(3) : renderLettersGrid(7)}
        </div>
      )}

      {/* Layout 2: Stacked numbers on top, letters below */}
      {config.layout === 2 && (
        <div className="space-y-2">
          <div className="grid grid-cols-5 gap-1.5">
            {LAO_DIGITS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleAppend(d)}
                style={getKeyInlineStyle(d)}
                className={`${getKeyClasses(d)} font-mono-num min-h-[40px]`}
              >
                {d}
              </button>
            ))}
          </div>
          {renderLettersGrid(8)}
        </div>
      )}

      {/* Layout 3: Horizontal scrolling Lao letter strip on top + large number pad */}
      {config.layout === 3 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {LAO_CONSONANTS.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => handleAppend(ch)}
                style={getKeyInlineStyle(ch)}
                className={`${getKeyClasses(ch)} min-w-[44px] shrink-0`}
              >
                {ch}
              </button>
            ))}
          </div>
          {renderNumberPad(3)}
        </div>
      )}

      {/* Layout 4: Compact single-grid with numbers and letters together */}
      {config.layout === 4 && (
        <div className="space-y-1.5">
          <div className="grid grid-cols-10 gap-1">
            {LAO_DIGITS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleAppend(d)}
                style={getKeyInlineStyle(d)}
                className={`${getKeyClasses(d)} font-mono-num min-h-[40px] text-sm`}
              >
                {d}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-8 gap-1">
            {LAO_CONSONANTS.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => handleAppend(ch)}
                style={getKeyInlineStyle(ch)}
                className={`${getKeyClasses(ch)} min-h-[40px] text-sm`}
              >
                {ch}
              </button>
            ))}
            <button
              type="button"
              onClick={handleSpace}
              style={getKeyInlineStyle('SPACE', true)}
              className={`${getKeyClasses('SPACE', true)} min-h-[40px]`}
              aria-label="ຍະຫວ່າງ"
            >
              <Space className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              style={getKeyInlineStyle('BACK', true)}
              className={`${getKeyClasses('BACK', true)} min-h-[40px] col-span-2`}
              aria-label="ລຶບ"
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
