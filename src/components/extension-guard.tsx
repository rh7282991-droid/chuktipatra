// Some browser extensions (1ClickVPN and others) stamp their own attributes on
// every <div> before React starts, and `next dev` then covers the page with a
// hydration error that has nothing to do with our code. This takes the stamps
// off again. Development only: the live site has no such overlay.
const STRIP = `(() => {
  const names = ["bis_skin_checked", "bis_register"];
  const seen = new MutationObserver((list) => {
    for (const m of list) if (m.target.hasAttribute(m.attributeName)) m.target.removeAttribute(m.attributeName);
  });
  seen.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: names });
  for (const n of names) for (const el of document.querySelectorAll("[" + n + "]")) el.removeAttribute(n);
  addEventListener("load", () => setTimeout(() => seen.disconnect(), 10000));
})()`;

export function ExtensionGuard() {
  if (process.env.NODE_ENV !== "development") return null;
  return <script dangerouslySetInnerHTML={{ __html: STRIP }} />;
}
