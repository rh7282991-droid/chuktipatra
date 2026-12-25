// Runs in the browser before React starts. It only keeps two false alarms out
// of the `next dev` error box; the live site gets an empty file.
if (process.env.NODE_ENV === "development") {
  // 1. Some browser extensions (1ClickVPN and others) stamp their own
  // attributes on every <div> before React starts, which reads as a hydration
  // error. Take the stamps off again until the page has settled.
  const stamps = ["bis_skin_checked", "bis_register"];
  const watcher = new MutationObserver((list) => {
    for (const m of list) {
      const el = m.target as Element;
      if (el.hasAttribute(m.attributeName!)) el.removeAttribute(m.attributeName!);
    }
  });
  watcher.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: stamps });
  for (const s of stamps) for (const el of document.querySelectorAll(`[${s}]`)) el.removeAttribute(s);

  // 2. Next's own router (InnerLayoutRouter, 16.5.3) calls use() only while a
  // page is loading, and React complains when a link is clicked twice quickly.
  // Only that one component is excused: the same mistake in our code still
  // shows. Remove once Next fixes it.
  const settle = () => {
    const report = console.error;
    console.error = (...args: unknown[]) => {
      const e = args[0];
      if (e instanceof Error && e.message.startsWith("This library called use() to suspend") && /\bat InnerLayoutRouter\b/.test(e.stack ?? "")) return;
      report.apply(console, args);
    };
    setTimeout(() => watcher.disconnect(), 10_000);
  };
  // After load, because Next puts its own console.error in place while starting.
  if (document.readyState === "complete") setTimeout(settle);
  else addEventListener("load", () => setTimeout(settle));
}

export {};
