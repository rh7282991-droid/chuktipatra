import { startTransition, type FormEvent } from "react";

/** onSubmit handler that runs a useActionState action without letting
 *  React reset the form afterwards, so typed values survive an error. */
export function submitWithoutReset(action: (data: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
}
