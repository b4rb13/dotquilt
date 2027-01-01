/** The playground's controls: a choice of chips and a slider with its value. */
import { Radio, RadioGroup } from '@ui-sdk/react/radio';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Slider } from '@/components/ui/slider';

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  icons = false,
}: {
  label: string;
  value: T;
  /** Value, name, and with `icons` the picture that stands for it. */
  options: readonly (readonly [T, string, ReactNode?])[];
  onChange: (value: T) => void;
  icons?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <p id={id} className="mb-2 text-sm">
        {label}
      </p>
      <RadioGroup
        aria-labelledby={id}
        value={value}
        onValueChange={(next) => onChange(next as T)}
        className={
          icons ? 'grid grid-cols-5 gap-1.5' : 'flex flex-wrap gap-1.5'
        }
      >
        {options.map(([key, name, icon]) => (
          <Radio
            key={key || 'default'}
            value={key}
            {...(icons && { 'aria-label': name, title: name })}
            className="choice inline-flex h-8 items-center justify-center rounded-md border px-2.5 text-[0.8125rem] text-muted-foreground transition-[color,border-color,background-color] duration-320 ease-settle hover:text-foreground aria-checked:border-primary aria-checked:bg-(--dq-accent-soft) aria-checked:text-foreground max-md:h-11 max-md:min-w-11"
          >
            {icons ? icon : name}
          </Radio>
        ))}
      </RadioGroup>
    </div>
  );
}

/** A short text. `onChange` hears it after a short rest, or on Enter. */
export function TextField({
  label,
  hint,
  value,
  onChange,
  maxLength,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The rest may end after a newer render: call that one's handler.
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => () => clearTimeout(rest.current), []);
  const settle = (text: string, wait: number) => {
    clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      if (text.trim()) latest.current(text.trim());
    }, wait);
  };
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm">
        {label}
      </label>
      {/* 16px keeps iPhones from zooming in on it. */}
      <input
        id={id}
        name="own"
        type="text"
        value={draft}
        maxLength={maxLength}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          setDraft(event.target.value);
          settle(event.target.value, 600);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing)
            settle(draft, 0);
        }}
        // An empty field shows again what is on the stage.
        onBlur={() => draft.trim() || setDraft(value)}
        className="h-10 w-full rounded-md border border-(--dq-line-2) bg-(--dq-surface) px-3 text-base text-foreground max-md:h-11"
      />
      <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted-foreground">
        {hint}
      </p>
    </div>
  );
}

/**
 * Shows its value while it moves. `onChange` hears it when it is let go, or
 * after a short rest: assistive technology may never let go.
 */
export function Range({
  label,
  name,
  value,
  show,
  onChange,
  ...range
}: {
  label: string;
  name: string;
  value: number;
  show: (value: number) => string;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
}) {
  const [draft, setDraft] = useState(value);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    setDraft(value);
    return () => clearTimeout(rest.current);
  }, [value]);
  // The rest may end after a newer render: call that one's handler.
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  const first = (next: number | readonly number[]) => [next].flat()[0] ?? value;
  return (
    <div>
      <p className="flex justify-between text-sm">
        {label}
        <output
          name={`${name}-out`}
          className="text-muted-foreground tabular-nums"
        >
          {show(draft)}
        </output>
      </p>
      <Slider
        aria-label={label}
        value={[draft]}
        onValueChange={(next) => {
          const now = first(next);
          setDraft(now);
          clearTimeout(rest.current);
          rest.current = setTimeout(() => latest.current(now), 400);
        }}
        onValueCommit={(next) => {
          clearTimeout(rest.current);
          onChange(first(next));
        }}
        className="flex h-8 items-center max-md:h-11"
        {...range}
      />
    </div>
  );
}
