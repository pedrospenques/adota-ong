export function setDialogBusy(dialog, root = document) {
  if (!dialog) return;
  dialog.busy = true;
  root.querySelectorAll('[data-action="dialog-cancel"], [data-action="dialog-confirm"]')
    .forEach((button) => { button.disabled = true; });
  const confirmButton = root.querySelector('[data-action="dialog-confirm"]');
  if (confirmButton) confirmButton.textContent = 'Aguarde…';
}

export function preserveDialogElement({ dialog, previousDialog, previousElement, root = document }) {
  if (!dialog) return null;
  const renderedElement = root.querySelector('.dialog-backdrop');
  if (dialog === previousDialog && previousElement && renderedElement !== previousElement) {
    renderedElement?.replaceWith(previousElement);
    return previousElement;
  }
  return renderedElement;
}
