export function isCovered(element: HTMLElement): boolean {
  return element.closest("[aria-hidden='true'], [inert]") !== null;
}

export function isFormFieldTarget(event: KeyboardEvent): boolean {
  const { target } = event;

  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select"))
  );
}
