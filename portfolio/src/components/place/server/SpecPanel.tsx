import { Fragment } from "react";
import { HOST, useServer } from "./facts";
import { DOWN, READY } from "./layout";

/** What this machine is, for as long as the visitor wants it on the screen. */
export function SpecPanel({ touch }: { touch: boolean }) {
  const { t, spec, status, fresh } = useServer();
  const state = (name: string) =>
    fresh ? status?.nodes?.list?.find((n) => n.name === name)?.ready : undefined;
  const rows = [
    [t.processor, spec.cpu],
    [t.cores, spec.cores],
    [t.clock, spec.clock],
    [t.memory, spec.ram],
    [t.storage, spec.disk],
    [t.runs, "Proxmox VE"],
  ];
  return (
    <section
      className={`pointer-events-none absolute z-20 border-l-2 border-brass bg-black/65 px-5 py-4 font-mono text-xs text-fg-2 ${
        touch ? "right-6 top-16 max-w-[calc(100vw-3rem)]" : "bottom-14 left-6 w-[370px]"
      }`}
    >
      <p className="text-[10px] uppercase tracking-[0.18em] text-brass">{t.inside(HOST.host)}</p>
      <h2 className="mb-3 mt-1 text-[15px] text-fg">{spec.machine}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
        {rows.map(([k, v]) => (
          <Fragment key={k}>
            <dt className="text-fg-3">{k}</dt>
            <dd>{v}</dd>
          </Fragment>
        ))}
        {HOST.nodes.map((n, i) => {
          const ready = state(n);
          return (
            <Fragment key={n}>
              <dt className="text-fg-3">{i ? t.worker : t.controlPlane}</dt>
              <dd className="flex items-center gap-2">
                <span
                  className="size-1.5 rounded-full"
                  style={{ background: ready === undefined ? "#777" : ready ? READY : DOWN }}
                />
                {n}
              </dd>
            </Fragment>
          );
        })}
      </dl>
    </section>
  );
}
