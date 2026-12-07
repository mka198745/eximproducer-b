import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#1F5EFF]/30 disabled:cursor-not-allowed disabled:opacity-60",
        variant === "primary" && "bg-[#1F5EFF] text-white shadow-sm hover:bg-[#184fd1]",
        variant === "secondary" &&
          "border border-slate-200 bg-white text-[#172033] hover:border-slate-300 hover:bg-slate-50",
        variant === "ghost" && "text-slate-600 hover:bg-slate-100 hover:text-[#0B1F3A]",
        variant === "danger" && "bg-red-600 text-white hover:bg-red-700",
        size === "sm" && "h-9 px-3 text-sm",
        size === "md" && "h-11 px-4 text-sm",
        size === "lg" && "h-12 px-5 text-base",
        className,
      )}
      {...props}
    />
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
};

export function Input({ label, error, hint, className, id, ...props }: InputProps) {
  const inputId = id ?? props.name;
  return (
    <label className="block" htmlFor={inputId}>
      {label ? <span className="mb-1.5 block text-sm font-medium text-[#172033]">{label}</span> : null}
      <input
        id={inputId}
        className={cn(
          "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#172033] outline-none transition placeholder:text-slate-400 focus:border-[#1F5EFF] focus:ring-4 focus:ring-[#1F5EFF]/10 disabled:bg-slate-50",
          error && "border-red-400 focus:border-red-500 focus:ring-red-100",
          className,
        )}
        {...props}
      />
      {error ? <span className="mt-1.5 block text-xs text-red-600">{error}</span> : null}
      {!error && hint ? <span className="mt-1.5 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  children: ReactNode;
};

export function Select({ label, className, id, children, ...props }: SelectProps) {
  return (
    <label className="block" htmlFor={id ?? props.name}>
      {label ? <span className="mb-1.5 block text-sm font-medium text-[#172033]">{label}</span> : null}
      <select
        id={id ?? props.name}
        className={cn(
          "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#172033] outline-none transition focus:border-[#1F5EFF] focus:ring-4 focus:ring-[#1F5EFF]/10 disabled:bg-slate-50",
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  hint?: string;
};

export function Textarea({ label, hint, className, id, ...props }: TextareaProps) {
  return (
    <label className="block" htmlFor={id ?? props.name}>
      {label ? <span className="mb-1.5 block text-sm font-medium text-[#172033]">{label}</span> : null}
      <textarea
        id={id ?? props.name}
        className={cn(
          "min-h-28 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-[#172033] outline-none transition placeholder:text-slate-400 focus:border-[#1F5EFF] focus:ring-4 focus:ring-[#1F5EFF]/10",
          className,
        )}
        {...props}
      />
      {hint ? <span className="mt-1.5 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(11,31,58,0.03)]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function Badge({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: "slate" | "blue" | "green" | "amber" | "red" | "navy";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        tone === "slate" && "bg-slate-100 text-slate-600",
        tone === "blue" && "bg-blue-50 text-[#1F5EFF]",
        tone === "green" && "bg-emerald-50 text-[#00875A]",
        tone === "amber" && "bg-amber-50 text-amber-700",
        tone === "red" && "bg-red-50 text-red-700",
        tone === "navy" && "bg-[#0B1F3A] text-white",
      )}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon ? <div className="mb-4 rounded-2xl bg-slate-100 p-3 text-slate-500">{icon}</div> : null}
      <h3 className="font-semibold text-[#172033]">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}