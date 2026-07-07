import type { ReactNode } from "react";

type PageHeaderProps = {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode[];
  sticky?: boolean;
};

export function PageHeader({ eyebrow, title, description, actions, sticky }: PageHeaderProps) {
  return (
    <header
      className={`bento-card bento-grid rounded-[2rem] px-5 py-5 sm:px-6 ${
        sticky ? "sticky top-4 z-10" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
          {eyebrow}
        </p>
        <div className="flex gap-3">
        {actions?.map((action,index)=>{
          return <div key={index} className="flex items-center gap-3">{action}</div>;
          })}
        {/* {actions ? <div className="flex items-center gap-3">{actions}</div> : null} */}
        </div>
      </div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
        {title}
      </h1>
      {description ? (
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          {description}
        </p>
      ) : null}
    </header>
  );
}
