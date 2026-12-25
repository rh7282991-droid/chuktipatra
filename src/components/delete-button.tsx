"use client";

export function DeleteButton({
  action,
  label,
  confirmText,
  className = "btn-danger w-full sm:w-auto",
}: {
  action: () => Promise<void>;
  label: string;
  confirmText: string;
  className?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
    >
      <button className={className}>{label}</button>
    </form>
  );
}
