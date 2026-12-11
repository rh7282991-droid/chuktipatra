import { setLang } from "@/app/actions/lang";
import { IconLanguage } from "@/components/icons";

/** Switches bn ⇄ en via a cookie. Works without client JavaScript. */
export function LangToggle({
  label,
  next,
  className = "btn-ghost px-3 py-2",
}: {
  label: string;
  next: "bn" | "en";
  className?: string;
}) {
  return (
    <form action={setLang}>
      <input type="hidden" name="lang" value={next} />
      <button className={className} aria-label="Change language">
        <IconLanguage size={16} />
        <span>{label}</span>
      </button>
    </form>
  );
}
