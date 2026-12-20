// Gegenstück zu protectEmails() in src/lib/email.ts: <span data-mail="…"> wieder zu mailto-Links machen.

function decode(encoded: string): string {
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  return [...new TextDecoder().decode(bytes)].reverse().join('');
}

export function revealEmails(root: ParentNode = document) {
  // Dokumentreihenfolge: äußere Links zuerst, die Adressen darin landen dabei im neuen <a>
  for (const element of root.querySelectorAll<HTMLElement>('[data-mail]')) {
    let target: string;
    try {
      target = decode(element.dataset.mail ?? '');
    } catch {
      continue;
    }
    if (!target) continue;

    if (element.hasAttribute('data-mail-link')) {
      // Ehemaliger mailto-Link: Inhalt (Linktext) behalten
      const link = document.createElement('a');
      link.href = `mailto:${target}`;
      link.append(...element.childNodes);
      element.replaceWith(link);
    } else if (element.closest('a')) {
      // Adresse steht schon in einem Link: nur den Text zeigen
      element.replaceWith(target);
    } else {
      const link = document.createElement('a');
      link.href = `mailto:${target}`;
      link.textContent = target;
      element.replaceWith(link);
    }
  }
}
